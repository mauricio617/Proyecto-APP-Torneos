'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type Tournament = {
  id: number;
  name: string;
  year: number;
  created_at: string;
  registration_open: boolean;
  start_date: string | null;
  end_date: string | null;
  phases_count?: number;
};

export default function TournamentsPage() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTournaments();
  }, []);

  const fetchTournaments = async () => {
    try {
      // Obtener torneos con conteo de fases
      const { data, error } = await supabase
        .from('tournaments')
        .select('*, phases(count)');

      if (error) throw error;

      // Procesar los datos para incluir el conteo de fases
      const processedData = data?.map(tournament => ({
        ...tournament,
        phases_count: tournament.phases?.count || 0
      })) || [];

      setTournaments(processedData);
    } catch (error: any) {
      console.error('Error al obtener torneos:', error);
      setError(error.message || 'Error al cargar los torneos');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'No definida';
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <div className="py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Gestión de Torneos</h1>
          <Link 
            href="/admin/torneos/crear" 
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Crear Torneo
          </Link>
        </div>
        
        <div className="mt-6">
          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6">
              <p className="text-red-700">{error}</p>
            </div>
          )}
          
          {loading ? (
            <div className="animate-pulse space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg p-4">
                  <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                </div>
              ))}
            </div>
          ) : tournaments.length === 0 ? (
            <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg p-6 text-center">
              <p className="text-gray-500 dark:text-gray-400">No hay torneos registrados.</p>
              <p className="mt-2 text-gray-500 dark:text-gray-400">
                <Link href="/admin/torneos/crear" className="text-blue-600 hover:text-blue-800 dark:text-blue-400">
                  Crea un nuevo torneo
                </Link> para comenzar.
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg">
              <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                {tournaments.map((tournament) => (
                  <li key={tournament.id}>
                    <div className="px-4 py-4 sm:px-6">
                      <div className="flex items-center justify-between">
                        <Link 
                          href={`/admin/torneos/${tournament.id}`}
                          className="text-sm font-medium text-blue-600 truncate hover:text-blue-800 hover:underline"
                        >
                          {tournament.name} ({tournament.year})
                        </Link>
                        <div className="ml-2 flex-shrink-0 flex">
                          <p className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${tournament.registration_open ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                            {tournament.registration_open ? 'Inscripciones abiertas' : 'Inscripciones cerradas'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 sm:flex sm:justify-between">
                        <div className="sm:flex">
                          <p className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                            <svg className="flex-shrink-0 mr-1.5 h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                            </svg>
                            Fechas: {formatDate(tournament.start_date)} - {formatDate(tournament.end_date)}
                          </p>
                        </div>
                        <div className="mt-2 flex items-center text-sm text-gray-500 dark:text-gray-400 sm:mt-0">
                          <svg className="flex-shrink-0 mr-1.5 h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                          </svg>
                          <p>
                            {tournament.phases_count} fases configuradas
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex space-x-2">
                        <Link 
                          href={`/admin/torneos/${tournament.id}/fases`}
                          className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          Gestionar fases
                        </Link>
                        <span className="text-gray-300">|</span>
                        <Link 
                          href={`/admin/torneos/${tournament.id}/equipos`}
                          className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          Asignar equipos
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}