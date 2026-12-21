
import {
    Body,
    Container,
    Head,
    Heading,
    Html,
    Preview,
    Text,
    Section,
    Link,
    Hr,
    Button,
    Tailwind
} from "@react-email/components";
import * as React from "react";

interface ProjectEducationalEmailProps {
    name?: string;
    projectName?: string;
    courseUrl?: string;
}

export const ProjectEducationalEmail = ({
    name = "Explorador",
    projectName = "Pandora's",
    courseUrl = "https://pandoras.finance/v3"
}: ProjectEducationalEmailProps) => {
    
    return (
        <Html>
            <Head />
            <Preview>Siguientes pasos de {projectName}</Preview>
            <Tailwind>
                <Body style={{ ...main, backgroundColor: "#ffffff" }} className="bg-white font-sans px-2">
                    <Container style={container} className="mx-auto py-10 max-w-[580px]">
                        <Section className="mb-8 text-center">
                            <Text className="text-black text-[10px] tracking-[4px] font-bold uppercase">
                                PANDORA'S // EDUCATION ENGINE
                            </Text>
                        </Section>

                        <Heading className="text-black text-2xl font-bold text-left mb-6">
                            Siguientes pasos de {projectName}
                        </Heading>

                        <Text className="text-zinc-700 text-base leading-relaxed mb-6">
                            Hola {name},
                        </Text>

                        <Text className="text-zinc-700 text-base leading-relaxed mb-6">
                            He estado siguiendo tu interés en <strong>{projectName}</strong>.
                            Antes de decidir conviene entender el mecanismo completo: qué se conecta, quién autoriza y qué evidencia queda.
                        </Text>

                        <Section className="p-8 bg-zinc-50 border border-zinc-200 rounded-[2rem] my-8 shadow-sm">
                            <Heading as="h3" className="text-black text-lg font-bold mb-4 text-center">
                                Conoce {projectName}
                            </Heading>
                            <Text className="text-zinc-600 text-sm leading-relaxed mb-6 text-center">
                                Revisa cómo operan las capacidades de Pandora's y qué tipo de proyectos, operaciones y activos reales se pueden ordenar.
                            </Text>

                            <Button
                                className="bg-black text-white text-sm font-bold no-underline text-center px-10 py-5 rounded-2xl w-full"
                                href={courseUrl}
                            >
                                Ver el enfoque completo →
                            </Button>
                        </Section>

                        <Hr className="border-zinc-200 my-8" />

                        <Text className="text-zinc-700 text-sm leading-relaxed mb-6">
                            <strong>¿Por qué recibiste esto?</strong><br />
                            Te registraste con interés en {projectName} y aceptaste recibir información por correo. Puedes pedir la baja en cualquier momento.
                        </Text>

                        <Text className="text-black text-base font-bold mt-8">
                            — Pandora's AI Architect & Team
                        </Text>

                        <Section className="mt-12 text-center">
                            <Text className="text-zinc-400 text-[10px] italic uppercase tracking-tighter">
                                Este es un activo educativo personalizado de alta fidelidad. 
                                <br />© 2026 Pandora's Finance Protocol.
                            </Text>
                        </Section>
                    </Container>
                </Body>
            </Tailwind>
        </Html>
    );
};

export default ProjectEducationalEmail;

const main = {
    backgroundColor: "#ffffff",
};

const container = {
    margin: "0 auto",
};
