'use client';

import React, { useState } from 'react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

interface WizardProps {
  onComplete: (data: {
    companyName: string;
    industry: string;
    description: string;
    schedule: string;
    phone: string;
    email: string;
    services: string[];
    faqs: { question: string; answer: string }[];
  }) => void;
}

export function StarterKnowledgeWizard({ onComplete }: WizardProps) {
  const { tr } = usePortalI18n();
  const [step, setStep] = useState(1);
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('Real Estate');
  const [description, setDescription] = useState('');
  const [schedule, setSchedule] = useState(() => tr('Lun-Vie 9:00 a 18:00 hrs', 'Mon-Fri 9:00 AM to 6:00 PM'));
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [services, setServices] = useState<string[]>(['', '']);
  const [faqs, setFaqs] = useState<{ question: string; answer: string }[]>(() => [
    {
      question: tr('¿Cuáles son los métodos de pago aceptados?', 'What payment methods are accepted?'),
      answer: tr('Aceptamos transferencias bancarias, tarjetas de crédito y SPEI.', 'We accept bank transfers, credit cards, and SPEI.'),
    },
    {
      question: tr('¿Cómo puedo solicitar una cotización?', 'How can I request a quote?'),
      answer: tr('Puedes dejar tus datos aquí o escribirnos directamente.', 'You can leave your details here or write to us directly.'),
    },
  ]);

  const handleServiceChange = (idx: number, val: string) => {
    const next = [...services];
    next[idx] = val;
    setServices(next);
  };

  const addService = () => setServices([...services, '']);

  const handleFaqChange = (idx: number, field: 'question' | 'answer', val: string) => {
    const next = [...faqs];
    const item = next[idx];
    if (item) {
      item[field] = val;
      setFaqs(next);
    }
  };

  const addFaq = () => setFaqs([...faqs, { question: '', answer: '' }]);

  const submit = () => {
    onComplete({
      companyName,
      industry,
      description,
      schedule,
      phone,
      email,
      services: services.filter(Boolean),
      faqs: faqs.filter(f => f.question && f.answer),
    });
  };

  return (
    <div style={{ background: '#0F0F18', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 32, maxWidth: 640, margin: '0 auto', color: '#fff' }}>
      {/* Wizard Progress Bar */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 28 }}>
        {[1, 2, 3, 4].map(s => (
          <div key={s} style={{ flex: 1, height: 4, borderRadius: 2, background: s <= step ? 'linear-gradient(135deg,#7c3aed,#4f46e5)' : 'rgba(255,255,255,0.1)' }} />
        ))}
      </div>

      {step === 1 && (
        <div>
          <h2 style={{ fontSize: 20, margin: '0 0 8px' }}>{tr('Paso 1: Información Básica', 'Step 1: Basic Information')}</h2>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, margin: '0 0 20px' }}>{tr('Cuéntale a Hermes sobre tu empresa para calibrar sus respuestas.', 'Tell Hermes about your company so it can calibrate its answers.')}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', display: 'block', marginBottom: 6 }}>{tr('Nombre de la Empresa', 'Company Name')}</label>
              <input value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder={tr('Ej. Patrimonial Real Estate', 'e.g. Patrimonial Real Estate')} style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', display: 'block', marginBottom: 6 }}>{tr('Industria', 'Industry')}</label>
              <select value={industry} onChange={e => setIndustry(e.target.value)} style={inputStyle}>
                <option value="Real Estate">{tr('Real Estate / Inmobiliaria', 'Real Estate')}</option>
                <option value="Automotriz">{tr('Automotriz', 'Automotive')}</option>
                <option value="Legal">{tr('Servicios Legales / Consultoría', 'Legal Services / Consulting')}</option>
                <option value="SaaS">{tr('Tecnología / SaaS', 'Technology / SaaS')}</option>
                <option value="Salud">{tr('Salud / Clínicas', 'Health / Clinics')}</option>
                <option value="Otro">{tr('Otro', 'Other')}</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', display: 'block', marginBottom: 6 }}>{tr('Descripción Corta', 'Short Description')}</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder={tr('¿Qué hace tu empresa y cuál es su valor principal?', 'What does your company do and what is its main value?')} rows={3} style={{ ...inputStyle, resize: 'none' }} />
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <h2 style={{ fontSize: 20, margin: '0 0 8px' }}>{tr('Paso 2: Horarios y Contacto', 'Step 2: Hours and Contact')}</h2>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, margin: '0 0 20px' }}>{tr('Hermes ofrecerá estos datos cuando los clientes pregunten por atención.', 'Hermes will provide this information when customers ask about service.')}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', display: 'block', marginBottom: 6 }}>{tr('Horario de Atención', 'Service Hours')}</label>
              <input value={schedule} onChange={e => setSchedule(e.target.value)} placeholder={tr('Ej. Lunes a Viernes de 9 a 18 hrs', 'e.g. Monday to Friday 9 AM to 6 PM')} style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', display: 'block', marginBottom: 6 }}>{tr('Teléfono / WhatsApp de Soporte', 'Support Phone / WhatsApp')}</label>
              <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+52 55 1234 5678" style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', display: 'block', marginBottom: 6 }}>{tr('Email Corporativo', 'Corporate Email')}</label>
              <input value={email} onChange={e => setEmail(e.target.value)} placeholder={tr('contacto@empresa.com', 'contact@company.com')} style={inputStyle} />
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div>
          <h2 style={{ fontSize: 20, margin: '0 0 8px' }}>{tr('Paso 3: Servicios o Productos Principales', 'Step 3: Main Services or Products')}</h2>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, margin: '0 0 20px' }}>{tr('Menciona los servicios o productos clave que Hermes debe promover.', 'List the key services or products Hermes should promote.')}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {services.map((serv, i) => (
              <input key={i} value={serv} onChange={e => handleServiceChange(i, e.target.value)} placeholder={tr(`Servicio ${i + 1}`, `Service ${i + 1}`)} style={inputStyle} />
            ))}
            <button onClick={addService} type="button" style={{ background: 'transparent', border: '1px dashed rgba(255,255,255,0.2)', color: '#a78bfa', padding: '8px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 12 }}>+ {tr('Agregar otro servicio', 'Add another service')}</button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div>
          <h2 style={{ fontSize: 20, margin: '0 0 8px' }}>{tr('Paso 4: Preguntas Frecuentes (FAQs)', 'Step 4: Frequently Asked Questions (FAQs)')}</h2>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, margin: '0 0 20px' }}>{tr('Preguntas comunes de tus clientes y las respuestas exactas de Hermes.', 'Common customer questions and Hermes\'s exact answers.')}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {faqs.map((faq, i) => (
              <div key={i} style={{ background: 'rgba(255,255,255,0.02)', padding: 12, borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)' }}>
                <input value={faq.question} onChange={e => handleFaqChange(i, 'question', e.target.value)} placeholder={tr('Pregunta', 'Question')} style={{ ...inputStyle, marginBottom: 8 }} />
                <textarea value={faq.answer} onChange={e => handleFaqChange(i, 'answer', e.target.value)} placeholder={tr('Respuesta', 'Answer')} rows={2} style={{ ...inputStyle, resize: 'none' }} />
              </div>
            ))}
            <button onClick={addFaq} type="button" style={{ background: 'transparent', border: '1px dashed rgba(255,255,255,0.2)', color: '#a78bfa', padding: '8px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 12 }}>+ {tr('Agregar FAQ', 'Add FAQ')}</button>
          </div>
        </div>
      )}

      {/* Buttons */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 28 }}>
        {step > 1 ? (
          <button onClick={() => setStep(step - 1)} style={{ background: 'rgba(255,255,255,0.05)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', padding: '10px 20px', borderRadius: 8, cursor: 'pointer', fontSize: 13 }}>{tr('Anterior', 'Previous')}</button>
        ) : <div />}

        {step < 4 ? (
          <button onClick={() => setStep(step + 1)} style={{ background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: '#fff', border: 'none', padding: '10px 24px', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>{tr('Siguiente →', 'Next →')}</button>
        ) : (
          <button onClick={submit} style={{ background: 'linear-gradient(135deg,#10b981,#059669)', color: '#fff', border: 'none', padding: '10px 24px', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>{tr('Finalizar Configuración ✨', 'Finish Setup ✨')}</button>
        )}
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 8,
  padding: '10px 12px',
  color: '#fff',
  fontSize: 13,
  outline: 'none',
};
