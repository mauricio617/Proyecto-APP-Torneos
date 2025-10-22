'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

type Player = {
  id: string;
  full_name: string;
  document_id: string;
  birth_date: string;
  player_type: string;
  status: 'PENDIENTE' | 'VALIDADO' | 'RECHAZADO';
  photo_url?: string;
  team_id: string;
  team?: {
    name: string;
  };
  documents?: {
    id: string;
    file_name: string;
    file_url: string;
  }[];
};

export default function ValidacionesPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchPendingPlayers();
  }, []);

  const fetchPendingPlayers = async () => {
    try {
      // Obtener jugadores con estado PENDIENTE
      const { data, error } = await supabase
        .from('players')
        .select(`
          *,
          team:teams(name)
        `)
        .eq('status', 'PENDIENTE');

      if (error) throw error;

      // Para cada jugador, obtener sus documentos
      const playersWithDocs = await Promise.all(
        (data || []).map(async (player) => {
          const { data: documents, error: docsError } = await supabase
            .from('documents')
            .select('*')
            .eq('player_id', player.id);

          if (docsError) console.error('Error al obtener documentos:', docsError);

          return {
            ...player,
            documents: documents || [],
          };
        })
      );

      setPlayers(playersWithDocs);
    } catch (error: any) {
      console.error('Error al obtener jugadores pendientes:', error);
      setError(error.message || 'Error al cargar los jugadores pendientes');
    } finally {
      setLoading(false);
    }
  };

  const handleValidatePlayer = async (playerId: string) => {
    setProcessingId(playerId);
    try {
      const { error } = await supabase
        .from('players')
        .update({ status: 'VALIDADO' })
        .eq('id', playerId);

      if (error) throw error;

      // Actualizar la lista de jugadores
      setPlayers(players.filter(player => player.id !== playerId));
    } catch (error: any) {
      console.error('Error al validar jugador:', error);
      setError(error.message || 'Error al validar jugador');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectPlayer = async (playerId: string) => {
    setProcessingId(playerId);
    try {
      const { error } = await supabase
        .from('players')
        .update({ status: 'RECHAZADO' })
        .eq('id', playerId);

      if (error) throw error;

      // Actualizar la lista de jugadores
      setPlayers(players.filter(player => player.id !== playerId));
    } catch (error: any) {
      console.error('Error al rechazar jugador:', error);
      setError(error.message || 'Error al rechazar jugador');
    } finally {
      setProcessingId(null);
    }
  };

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), 'dd/MM/yyyy', { locale: es });
    } catch (e) {
      return 'Fecha inválida';
    }
  };

  if (loading) {
    return (
      <div className="py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">Validación de Jugadores</h1>
          <div className="animate-pulse space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg p-4">
                <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">Validación de Jugadores</h1>
        
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {players.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg p-6 text-center">
            <p className="text-gray-500 dark:text-gray-400">No hay jugadores pendientes de validación.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {players.map((player) => (
              <div key={player.id} className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg">
                <div className="px-4 py-5 sm:px-6 flex justify-between items-start">
                  <div>
                    <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white">
                      {player.full_name}
                    </h3>
                    <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
                      Equipo: {player.team?.name}
                    </p>
                  </div>
                  {player.photo_url && (
                    <div className="flex-shrink-0">
                      <img 
                        src={player.photo_url} 
                        alt={player.full_name} 
                        className="h-20 w-20 rounded-full object-cover"
                      />
                    </div>
                  )}
                </div>
                <div className="border-t border-gray-200 dark:border-gray-700 px-4 py-5 sm:p-0">
                  <dl className="sm:divide-y sm:divide-gray-200 dark:sm:divide-gray-700">
                    <div className="py-4 sm:py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                      <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Cédula</dt>
                      <dd className="mt-1 text-sm text-gray-900 dark:text-white sm:mt-0 sm:col-span-2">
                        {player.document_id}
                      </dd>
                    </div>
                    <div className="py-4 sm:py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                      <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Fecha de nacimiento</dt>
                      <dd className="mt-1 text-sm text-gray-900 dark:text-white sm:mt-0 sm:col-span-2">
                        {formatDate(player.birth_date)}
                      </dd>
                    </div>
                    <div className="py-4 sm:py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                      <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Tipo de jugador</dt>
                      <dd className="mt-1 text-sm text-gray-900 dark:text-white sm:mt-0 sm:col-span-2">
                        {player.player_type}
                      </dd>
                    </div>
                    <div className="py-4 sm:py-5 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6">
                      <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Documentos</dt>
                      <dd className="mt-1 text-sm text-gray-900 dark:text-white sm:mt-0 sm:col-span-2">
                        {player.documents && player.documents.length > 0 ? (
                          <ul className="border border-gray-200 dark:border-gray-700 rounded-md divide-y divide-gray-200 dark:divide-gray-700">
                            {player.documents.map((doc) => (
                              <li key={doc.id} className="pl-3 pr-4 py-3 flex items-center justify-between text-sm">
                                <div className="w-0 flex-1 flex items-center">
                                  <svg className="flex-shrink-0 h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M8 4a3 3 0 00-3 3v4a5 5 0 0010 0V7a1 1 0 112 0v4a7 7 0 11-14 0V7a5 5 0 0110 0v4a3 3 0 11-6 0V7a1 1 0 012 0v4a1 1 0 102 0V7a3 3 0 00-3-3z" clipRule="evenodd" />
                                  </svg>
                                  <span className="ml-2 flex-1 w-0 truncate">{doc.file_name}</span>
                                </div>
                                <div className="ml-4 flex-shrink-0">
                                  <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400">
                                    Ver
                                  </a>
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-gray-500 dark:text-gray-400">No hay documentos</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
                <div className="border-t border-gray-200 dark:border-gray-700 px-4 py-4 sm:px-6 flex justify-end space-x-3">
                  <button
                    onClick={() => handleRejectPlayer(player.id)}
                    disabled={processingId === player.id}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:bg-red-300"
                  >
                    {processingId === player.id ? 'Procesando...' : 'Rechazar'}
                  </button>
                  <button
                    onClick={() => handleValidatePlayer(player.id)}
                    disabled={processingId === player.id}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:bg-green-300"
                  >
                    {processingId === player.id ? 'Procesando...' : 'Validar'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}