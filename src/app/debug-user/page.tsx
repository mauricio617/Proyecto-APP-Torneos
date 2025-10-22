'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface UserDebugInfo {
  authUser: any;
  profile: any;
  error?: string;
}

export default function DebugUserPage() {
  const [debugInfo, setDebugInfo] = useState<UserDebugInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrapping, setBootstrapping] = useState(false);

  useEffect(() => {
    async function getDebugInfo() {
      try {
        const { data: { session }, error: authError } = await supabase.auth.getSession();
        if (authError) {
          setDebugInfo({ authUser: null, profile: null, error: authError.message });
          setLoading(false);
          return;
        }
        if (!session?.user) {
          setDebugInfo({ authUser: null, profile: null, error: 'No hay sesión activa' });
          setLoading(false);
          return;
        }
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();

        setDebugInfo({
          authUser: {
            id: session.user.id,
            email: session.user.email,
            created_at: session.user.created_at,
          },
          profile,
          error: profileError?.message
        });
      } catch (error) {
        setDebugInfo({ authUser: null, profile: null, error: error instanceof Error ? error.message : 'Error desconocido' });
      } finally {
        setLoading(false);
      }
    }
    getDebugInfo();
  }, []);

  const bootstrapAdmin = async () => {
    try {
      setBootstrapping(true);
      const res = await fetch('/api/bootstrap/admin', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        alert('Bootstrap error: ' + (data?.error || res.statusText));
        return;
      }
      alert('Listo, ahora eres ADMIN. Recargando...');
      window.location.reload();
    } catch (e) {
      alert('Error llamando bootstrap: ' + (e instanceof Error ? e.message : 'Error desconocido'));
    } finally {
      setBootstrapping(false);
    }
  };

  const createProfile = async () => {
    if (!debugInfo?.authUser?.id) return;
    try {
      const { error } = await supabase
        .from('profiles')
        .insert({ id: debugInfo.authUser.id, full_name: debugInfo.authUser.email || 'Usuario', role: 'ADMIN' })
        .select()
        .single();
      if (error) alert('Error al crear perfil: ' + error.message);
      else {
        alert('Perfil creado con rol ADMIN');
        window.location.reload();
      }
    } catch (error) {
      alert('Error: ' + (error instanceof Error ? error.message : 'Error desconocido'));
    }
  };

  const updateToAdmin = async () => {
    if (!debugInfo?.authUser?.id) return;
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: 'ADMIN' })
        .eq('id', debugInfo.authUser.id)
        .select()
        .single();
      if (error) alert('Error al actualizar perfil: ' + error.message);
      else {
        alert('Perfil actualizado a ADMIN');
        window.location.reload();
      }
    } catch (error) {
      alert('Error: ' + (error instanceof Error ? error.message : 'Error desconocido'));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Cargando información del usuario...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-lg p-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">Debug: Información del Usuario</h1>
          <div className="space-y-6">
            <div className="border rounded-lg p-4">
              <h2 className="text-lg font-semibold text-gray-800 mb-3">Usuario Autenticado (auth.users)</h2>
              {debugInfo?.authUser ? (
                <div className="bg-green-50 p-3 rounded">
                  <pre className="text-sm text-gray-700">{JSON.stringify(debugInfo.authUser, null, 2)}</pre>
                </div>
              ) : (
                <div className="bg-red-50 p-3 rounded"><p className="text-red-700">❌ No hay usuario autenticado</p></div>
              )}
            </div>

            <div className="border rounded-lg p-4">
              <h2 className="text-lg font-semibold text-gray-800 mb-3">Perfil (public.profiles)</h2>
              {debugInfo?.profile ? (
                <div className="bg-green-50 p-3 rounded">
                  <pre className="text-sm text-gray-700">{JSON.stringify(debugInfo.profile, null, 2)}</pre>
                  <div className="mt-3">
                    <p className="font-medium">Rol actual: <span className={`px-2 py-1 rounded text-sm ${debugInfo.profile.role === 'ADMIN' ? 'bg-green-100 text-green-800' : debugInfo.profile.role === 'DELEGADO' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}>{debugInfo.profile.role}</span></p>
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 p-3 rounded">
                  <p className="text-yellow-700">⚠️ No existe perfil en la tabla profiles</p>
                  {debugInfo?.error && (<p className="text-red-600 text-sm mt-1">Error: {debugInfo.error}</p>)}
                </div>
              )}
            </div>

            <div className="border rounded-lg p-4">
              <h2 className="text-lg font-semibold text-gray-800 mb-3">Acciones</h2>
              <div className="space-y-3">
                {!debugInfo?.profile && debugInfo?.authUser && (
                  <>
                    <button onClick={bootstrapAdmin} disabled={bootstrapping} className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-medium">🚀 Bootstrap: Convertirme en ADMIN (si no hay otro)</button>
                    <p className="text-xs text-gray-500">Usa este botón solo una vez. Requiere que no exista otro ADMIN.</p>
                  </>
                )}

                {!debugInfo?.profile && debugInfo?.authUser && (
                  <button onClick={createProfile} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium">✅ Crear Perfil con Rol ADMIN (puede fallar por RLS)</button>
                )}

                {debugInfo?.profile && debugInfo.profile.role !== 'ADMIN' && (
                  <button onClick={updateToAdmin} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium">🔄 Cambiar Rol a ADMIN (puede fallar por RLS)</button>
                )}

                {debugInfo?.profile?.role === 'ADMIN' && (
                  <div className="bg-green-100 p-3 rounded">
                    <p className="text-green-800 font-medium">✅ Ya tienes rol ADMIN. Puedes acceder a <a href="/admin" className="underline">/admin</a></p>
                  </div>
                )}
              </div>
            </div>

            <div className="border rounded-lg p-4">
              <h2 className="text-lg font-semibold text-gray-800 mb-3">Diagnóstico</h2>
              <div className="space-y-2 text-sm">
                <p>✅ Usuario autenticado: {debugInfo?.authUser ? 'Sí' : 'No'}</p>
                <p>✅ Perfil existe: {debugInfo?.profile ? 'Sí' : 'No'}</p>
                <p>✅ Rol ADMIN: {debugInfo?.profile?.role === 'ADMIN' ? 'Sí' : 'No'}</p>
                <p>✅ Puede acceder a /admin: {debugInfo?.profile?.role === 'ADMIN' ? 'Sí' : 'No'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}