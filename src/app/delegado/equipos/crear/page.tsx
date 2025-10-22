'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function CreateTeamPage() {
  const [name, setName] = useState('');
  const [tournamentId, setTournamentId] = useState('');
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        setUserId(session.user.id);
        fetchTournaments();
      }
    };

    getSession();
  }, []);

  const fetchTournaments = async () => {
    try {
      // Obtener torneos disponibles para inscripción
      const { data, error } = await supabase
        .from('tournaments')
        .select('*')
        .eq('registration_open', true);

      if (error) throw error;
      setTournaments(data || []);
      if (data && data.length > 0) {
        setTournamentId(data[0].id);
      }
    } catch (error) {
      console.error('Error al obtener torneos:', error);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!userId) {
      setError('Debes iniciar sesión para crear un equipo');
      setLoading(false);
      return;
    }

    try {
      // Verificar si el usuario ya tiene un equipo en este torneo
      const { data: existingTeams, error: checkError } = await supabase
        .from('teams')
        .select('*')
        .eq('delegate_id', userId)
        .eq('tournament_id', tournamentId);

      if (checkError) throw checkError;

      if (existingTeams && existingTeams.length > 0) {
        setError('Ya tienes un equipo registrado en este torneo');
        setLoading(false);
        return;
      }

      // Crear el equipo
      const { data, error: insertError } = await supabase
        .from('teams')
        .insert([
          {
            name,
            tournament_id: tournamentId,
            delegate_id: userId,
            status: 'ACTIVO',
          },
        ])
        .select();

      if (insertError) throw insertError;

      setSuccess(true);
      setTimeout(() => {
        router.push(`/delegado/equipos/${data[0].id}`);
      }, 1500);
    } catch (error: any) {
      setError(error.message || 'Error al crear el equipo');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Crear Nuevo Equipo</h1>
        
        <div className="mt-6">
          <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg p-6">
            {error && (
              <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6">
                <p className="text-red-700">{error}</p>
              </div>
            )}
            
            {success && (
              <div className="bg-green-50 border-l-4 border-green-500 p-4 mb-6">
                <p className="text-green-700">Equipo creado con éxito. Redirigiendo...</p>
              </div>
            )}
            
            {tournaments.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-gray-500 dark:text-gray-400">No hay torneos disponibles para inscripción en este momento.</p>
                <p className="mt-2 text-gray-500 dark:text-gray-400">Por favor, contacta con un administrador.</p>
              </div>
            ) : (
              <form onSubmit={handleCreateTeam} className="space-y-6">
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Nombre del Equipo
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  />
                </div>
                
                <div>
                  <label htmlFor="tournament" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Torneo
                  </label>
                  <select
                    id="tournament"
                    name="tournament"
                    value={tournamentId}
                    onChange={(e) => setTournamentId(e.target.value)}
                    required
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  >
                    {tournaments.map((tournament) => (
                      <option key={tournament.id} value={tournament.id}>
                        {tournament.name}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <button
                    type="submit"
                    disabled={loading || success}
                    className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-300"
                  >
                    {loading ? 'Creando...' : 'Crear Equipo'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}