'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import ProfileButton from './ProfileButton';
import { supabase } from '@/lib/supabase';

export default function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [role, setRole] = useState<'ADMIN' | 'DELEGADO' | 'PUBLICO' | null>(null);

  useEffect(() => {
    const loadRoleForUser = async (userId?: string | null) => {
      try {
        if (!userId) { setRole(null); return; }
        const { data } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', userId)
          .single();
        if (data?.role) setRole(data.role as any);
        else setRole(null);
      } catch (e) {
        console.error('Error obteniendo rol de usuario', e);
        setRole(null);
      }
    };

    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      await loadRoleForUser(session?.user?.id || null);
    };

    init();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      await loadRoleForUser(session?.user?.id || null);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  return (
    <nav className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <Link href="/" className="text-xl font-bold text-gray-900 dark:text-white">
                Torneo Microfútbol
              </Link>
            </div>
            <div className="hidden sm:ml-6 sm:flex sm:space-x-8">
              <Link
                href="/torneos"
                className="border-transparent text-gray-500 hover:border-blue-500 hover:text-blue-700 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
              >
                Torneos
              </Link>
              <Link
                href="/equipos"
                className="border-transparent text-gray-500 hover:border-green-500 hover:text-green-700 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
              >
                Equipos
              </Link>
              <Link
                href="/partidos"
                className="border-transparent text-gray-500 hover:border-orange-500 hover:text-orange-700 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
              >
                Partidos
              </Link>
              {role === 'ADMIN' && (
                <>
                  <Link
                    href="/admin"
                    className="border-transparent text-gray-500 hover:border-purple-500 hover:text-purple-700 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
                  >
                    Admin
                  </Link>
                  <Link
                    href="/delegado/equipos/crear"
                    className="border-transparent text-gray-500 hover:border-blue-500 hover:text-blue-700 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
                  >
                    Crear Equipo
                  </Link>
                  <Link
                    href="/delegado/jugadores/crear"
                    className="border-transparent text-gray-500 hover:border-blue-500 hover:text-blue-700 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium"
                  >
                    Registrar Jugador
                  </Link>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center">
            <div className="hidden sm:ml-6 sm:flex sm:items-center">
              <ProfileButton />
            </div>
            <div className="-mr-2 flex items-center sm:hidden">
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
                aria-expanded={isMenuOpen}
              >
                <span className="sr-only">Abrir menú principal</span>
                <svg className={`${isMenuOpen ? 'hidden' : 'block'} h-6 w-6`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <svg className={`${isMenuOpen ? 'block' : 'hidden'} h-6 w-6`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className={`${isMenuOpen ? 'block' : 'hidden'} sm:hidden`}>
        <div className="pt-2 pb-3 space-y-1">
          <Link
            href="/torneos"
            className="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-600 hover:bg-gray-50 hover:border-blue-500 hover:text-blue-700"
            onClick={() => setIsMenuOpen(false)}
          >
            Torneos
          </Link>
          <Link
            href="/equipos"
            className="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-600 hover:bg-gray-50 hover:border-green-500 hover:text-green-700"
            onClick={() => setIsMenuOpen(false)}
          >
            Equipos
          </Link>
          <Link
            href="/partidos"
            className="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-600 hover:bg-gray-50 hover:border-orange-500 hover:text-orange-700"
            onClick={() => setIsMenuOpen(false)}
          >
            Partidos
          </Link>
          {role === 'ADMIN' && (
            <>
              <Link
                href="/admin"
                className="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-600 hover:bg-gray-50 hover:border-purple-500 hover:text-purple-700"
                onClick={() => setIsMenuOpen(false)}
              >
                Admin
              </Link>
              <Link
                href="/delegado/equipos/crear"
                className="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-600 hover:bg-gray-50 hover:border-blue-500 hover:text-blue-700"
                onClick={() => setIsMenuOpen(false)}
              >
                Crear Equipo
              </Link>
              <Link
                href="/delegado/jugadores/crear"
                className="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-600 hover:bg-gray-50 hover:border-blue-500 hover:text-blue-700"
                onClick={() => setIsMenuOpen(false)}
              >
                Registrar Jugador
              </Link>
              <div className="pt-4 pb-3 border-t border-gray-200">
                <div className="px-4">
                  <ProfileButton />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}