import React from 'react';
import { Redirect } from 'expo-router';

/** Compatibilidad: Configuración ahora vive dentro de Perfil. */
export default function SettingsRoute() {
  return <Redirect href="/profile" />;
}
