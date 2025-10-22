'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type Phase = {
  id: number;
  tournament_id: number;
  name: string;
  phase_order: number;
  format: 'LIGA' | 'GRUPOS' | 'ELIMINACION_DIRECTA';
  config: any;
  has_bonus: boolean;
};

type Tournament = {
  id: number;
  name: string;
  year: number;
};

export default function PhasesPage({ params }: { params: { id: string } }) {
  const [phases, setPhases] = useState<Phase[]>([]);
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingPhase, setEditingPhase] = useState<Phase | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    format: 'LIGA',
    has_bonus: false,
    config: {}
  });
  const router = useRouter();

  useEffect(() => {
    fetchTournamentAndPhases();
  }, [params.id]);

  const fetchTournamentAndPhases = async () => {
    try {
      // Obtener información del torneo
      const { data: tournamentData, error: tournamentError } = await supabase
        .from('tournaments')
        .select('id, name, year')
        .eq('id', params.id)
        .single();

      if (tournamentError) throw tournamentError;
      setTournament(tournamentData);

      // Obtener fases del torneo ordenadas por phase_order
      const { data: phasesData, error: phasesError } = await supabase
        .from('phases')
        .select('*')
        .eq('tournament_id', params.id)
        .order('phase_order', { ascending: true });

      if (phasesError) throw phasesError;
      setPhases(phasesData || []);
    } catch (error: any) {
      console.error('Error al obtener datos:', error);
      setError(error.message || 'Error al cargar los datos');
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePhase = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const newPhaseOrder = phases.length > 0 ? Math.max(...phases.map(p => p.phase_order)) + 1 : 1;
      
      const { data, error } = await supabase
        .from('phases')
        .insert([
          {
            tournament_id: Number(params.id),
            name: formData.name,
            phase_order: newPhaseOrder,
            format: formData.format,
            config: formData.config,
            has_bonus: formData.has_bonus
          }
        ])
        .select();

      if (error) throw error;

      // Actualizar la lista de fases
      setPhases([...phases, data[0]]);
      resetForm();
    } catch (error: any) {
      console.error('Error al crear fase:', error);
      setError(error.message || 'Error al crear la fase');
    }
  };

  const handleUpdatePhase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPhase) return;

    try {
      const { error } = await supabase
        .from('phases')
        .update({
          name: formData.name,
          format: formData.format,
          config: formData.config,
          has_bonus: formData.has_bonus
        })
        .eq('id', editingPhase.id);

      if (error) throw error;

      // Actualizar la fase en la lista local
      setPhases(phases.map(phase => 
        phase.id === editingPhase.id ? 
        { ...phase, name: formData.name, format: formData.format, config: formData.config, has_bonus: formData.has_bonus } : 
        phase
      ));
      resetForm();
    } catch (error: any) {
      console.error('Error al actualizar fase:', error);
      setError(error.message || 'Error al actualizar la fase');
    }
  };

  const handleDeletePhase = async (phaseId: number) => {
    if (!confirm('¿Estás seguro de eliminar esta fase? Esta acción no se puede deshacer.')) return;
    
    try {
      const { error } = await supabase
        .from('phases')
        .delete()
        .eq('id', phaseId);

      if (error) throw error;

      // Eliminar la fase de la lista local
      setPhases(phases.filter(phase => phase.id !== phaseId));
    } catch (error: any) {
      console.error('Error al eliminar fase:', error);
      setError(error.message || 'Error al eliminar la fase');
    }
  };

  const handleMovePhase = async (phaseId: number, direction: 'up' | 'down') => {
    const phaseIndex = phases.findIndex(p => p.id === phaseId);
    if (phaseIndex === -1) return;
    
    // No se puede mover más arriba si ya es el primero
    if (direction === 'up' && phaseIndex === 0) return;
    // No se puede mover más abajo si ya es el último
    if (direction === 'down' && phaseIndex === phases.length - 1) return;
    
    const swapIndex = direction === 'up' ? phaseIndex - 1 : phaseIndex + 1;
    const newPhases = [...phases];
    
    // Intercambiar los phase_order
    const tempOrder = newPhases[phaseIndex].phase_order;
    newPhases[phaseIndex].phase_order = newPhases[swapIndex].phase_order;
    newPhases[swapIndex].phase_order = tempOrder;
    
    // Intercambiar posiciones en el array
    [newPhases[phaseIndex], newPhases[swapIndex]] = [newPhases[swapIndex], newPhases[phaseIndex]];
    
    try {
      // Actualizar en la base de datos
      await Promise.all([
        supabase
          .from('phases')
          .update({ phase_order: newPhases[phaseIndex].phase_order })
          .eq('id', newPhases[phaseIndex].id),
        supabase
          .from('phases')
          .update({ phase_order: newPhases[swapIndex].phase_order })
          .eq('id', newPhases[swapIndex].id)
      ]);
      
      // Actualizar el estado local
      setPhases(newPhases);
    } catch (error: any) {
      console.error('Error al reordenar fases:', error);
      setError(error.message || 'Error al reordenar las fases');
    }
  };

  const handleEditPhase = (phase: Phase) => {
    setEditingPhase(phase);
    setFormData({
      name: phase.name,
      format: phase.format,
      has_bonus: phase.has_bonus,
      config: phase.config || {}
    });
    setShowForm(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      format: 'LIGA',
      has_bonus: false,
      config: {}
    });
    setEditingPhase(null);
    setShowForm(false);
  };

  const handleGenerateMatches = async (phaseId: number, format: string) => {
    if (format !== 'LIGA' && format !== 'GRUPOS') {
      alert('La generación automática de partidos solo está disponible para fases de tipo LIGA o GRUPOS');
      return;
    }
    
    if (!confirm('¿Estás seguro de generar los partidos para esta fase? Esta acción reemplazará cualquier partido existente.')) return;
    
    try {
      // Aquí llamaríamos a una Server Action para generar los partidos
      // Por ahora, simularemos una llamada a la API
      const response = await fetch(`/api/tournaments/${params.id}/phases/${phaseId}/generate-matches`, {
        method: 'POST',
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Error al generar los partidos');
      }
      
      alert('Partidos generados correctamente');
    } catch (error: any) {
      console.error('Error al generar partidos:', error);
      setError(error.message || 'Error al generar los partidos');
    }
  };

  const renderPhaseConfigForm = () => {
    switch (formData.format) {
      case 'LIGA':
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Puntos por victoria
              </label>
              <input
                type="number"
                value={formData.config.pointsPerWin || 3}
                onChange={(e) => setFormData({
                  ...formData,
                  config: { ...formData.config, pointsPerWin: Number(e.target.value) }
                })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Puntos por empate
              </label>
              <input
                type="number"
                value={formData.config.pointsPerDraw || 1}
                onChange={(e) => setFormData({
                  ...formData,
                  config: { ...formData.config, pointsPerDraw: Number(e.target.value) }
                })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Puntos por derrota
              </label>
              <input
                type="number"
                value={formData.config.pointsPerLoss || 0}
                onChange={(e) => setFormData({
                  ...formData,
                  config: { ...formData.config, pointsPerLoss: Number(e.target.value) }
                })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
          </div>
        );
      case 'GRUPOS':
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Número de grupos
              </label>
              <input
                type="number"
                value={formData.config.numberOfGroups || 2}
                onChange={(e) => setFormData({
                  ...formData,
                  config: { ...formData.config, numberOfGroups: Number(e.target.value) }
                })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Equipos que avanzan por grupo
              </label>
              <input
                type="number"
                value={formData.config.teamsAdvancingPerGroup || 2}
                onChange={(e) => setFormData({
                  ...formData,
                  config: { ...formData.config, teamsAdvancingPerGroup: Number(e.target.value) }
                })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Puntos por victoria
              </label>
              <input
                type="number"
                value={formData.config.pointsPerWin || 3}
                onChange={(e) => setFormData({
                  ...formData,
                  config: { ...formData.config, pointsPerWin: Number(e.target.value) }
                })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Puntos por empate
              </label>
              <input
                type="number"
                value={formData.config.pointsPerDraw || 1}
                onChange={(e) => setFormData({
                  ...formData,
                  config: { ...formData.config, pointsPerDraw: Number(e.target.value) }
                })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
          </div>
        );
      case 'ELIMINACION_DIRECTA':
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Tipo de eliminación
              </label>
              <select
                value={formData.config.eliminationType || 'SINGLE'}
                onChange={(e) => setFormData({
                  ...formData,
                  config: { ...formData.config, eliminationType: e.target.value }
                })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              >
                <option value="SINGLE">Simple (un partido)</option>
                <option value="DOUBLE">Doble (ida y vuelta)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Número de equipos
              </label>
              <select
                value={formData.config.numberOfTeams || 8}
                onChange={(e) => setFormData({
                  ...formData,
                  config: { ...formData.config, numberOfTeams: Number(e.target.value) }
                })}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              >
                <option value="4">4 equipos (semifinales)</option>
                <option value="8">8 equipos (cuartos de final)</option>
                <option value="16">16 equipos (octavos de final)</option>
              </select>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">Cargando...</h1>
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
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            Fases del Torneo: {tournament?.name} ({tournament?.year})
          </h1>
          <button
            onClick={() => {
              setEditingPhase(null);
              setFormData({
                name: '',
                format: 'LIGA',
                has_bonus: false,
                config: {}
              });
              setShowForm(!showForm);
            }}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            {showForm ? 'Cancelar' : 'Crear Fase'}
          </button>
        </div>
        
        <div className="mt-6">
          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6">
              <p className="text-red-700">{error}</p>
            </div>
          )}
          
          {showForm && (
            <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg p-6 mb-6">
              <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                {editingPhase ? 'Editar Fase' : 'Crear Nueva Fase'}
              </h2>
              <form onSubmit={editingPhase ? handleUpdatePhase : handleCreatePhase} className="space-y-6">
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Nombre de la Fase
                  </label>
                  <input
                    type="text"
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  />
                </div>
                
                <div>
                  <label htmlFor="format" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Formato
                  </label>
                  <select
                    id="format"
                    value={formData.format}
                    onChange={(e) => setFormData({ ...formData, format: e.target.value as any })}
                    required
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  >
                    <option value="LIGA">Liga (todos contra todos)</option>
                    <option value="GRUPOS">Grupos</option>
                    <option value="ELIMINACION_DIRECTA">Eliminación directa</option>
                  </select>
                </div>
                
                <div>
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="has_bonus"
                      checked={formData.has_bonus}
                      onChange={(e) => setFormData({ ...formData, has_bonus: e.target.checked })}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <label htmlFor="has_bonus" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                      Incluir puntos de bonificación
                    </label>
                  </div>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Los puntos de bonificación se pueden asignar manualmente a los equipos.
                  </p>
                </div>
                
                {/* Configuración específica según el formato */}
                {renderPhaseConfigForm()}
                
                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white dark:border-gray-600 dark:hover:bg-gray-600"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    {editingPhase ? 'Actualizar' : 'Crear'}
                  </button>
                </div>
              </form>
            </div>
          )}
          
          {phases.length === 0 ? (
            <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg p-6 text-center">
              <p className="text-gray-500 dark:text-gray-400">No hay fases configuradas para este torneo.</p>
              <p className="mt-2 text-gray-500 dark:text-gray-400">
                Haz clic en "Crear Fase" para comenzar a configurar el torneo.
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg">
              <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                {phases.map((phase) => (
                  <li key={phase.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                          {phase.name}
                        </h3>
                        <div className="mt-1 flex items-center">
                          <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                            {phase.format === 'LIGA' ? 'Liga' : 
                             phase.format === 'GRUPOS' ? 'Grupos' : 
                             'Eliminación Directa'}
                          </span>
                          {phase.has_bonus && (
                            <span className="ml-2 px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                              Con bonificación
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleMovePhase(phase.id, 'up')}
                          disabled={phases.indexOf(phase) === 0}
                          className="p-1 rounded-full text-gray-400 hover:text-gray-500 disabled:opacity-50"
                        >
                          <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z" clipRule="evenodd" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleMovePhase(phase.id, 'down')}
                          disabled={phases.indexOf(phase) === phases.length - 1}
                          className="p-1 rounded-full text-gray-400 hover:text-gray-500 disabled:opacity-50"
                        >
                          <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M14.707 10.293a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V5a1 1 0 012 0v7.586l2.293-2.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleEditPhase(phase)}
                          className="p-1 rounded-full text-gray-400 hover:text-gray-500"
                        >
                          <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeletePhase(phase.id)}
                          className="p-1 rounded-full text-red-400 hover:text-red-500"
                        >
                          <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div className="mt-4 flex justify-between items-center">
                      <div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Orden: {phase.phase_order}
                        </p>
                      </div>
                      <div>
                        {(phase.format === 'LIGA' || phase.format === 'GRUPOS') && (
                          <button
                            onClick={() => handleGenerateMatches(phase.id, phase.format)}
                            className="inline-flex items-center px-3 py-1 border border-transparent text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                          >
                            Generar Calendario
                          </button>
                        )}
                        <button
                          onClick={() => router.push(`/admin/torneos/${params.id}/fases/${phase.id}/equipos`)}
                          className="ml-2 inline-flex items-center px-3 py-1 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                        >
                          Asignar Equipos
                        </button>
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