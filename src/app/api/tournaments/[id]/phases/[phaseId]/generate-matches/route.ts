import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase';

// Algoritmo Round Robin para generar todos los partidos
function generateRoundRobinMatches(teamIds: number[]) {
  const matches = [];
  const teams = [...teamIds];
  
  // Si hay un número impar de equipos, añadir un "equipo fantasma" (null)
  if (teams.length % 2 !== 0) {
    teams.push(null);
  }
  
  const totalRounds = teams.length - 1;
  const matchesPerRound = teams.length / 2;
  
  for (let round = 0; round < totalRounds; round++) {
    for (let match = 0; match < matchesPerRound; match++) {
      const homeTeamIndex = (round + match) % (teams.length - 1);
      const awayTeamIndex = (teams.length - 1 - match + round) % (teams.length - 1);
      
      // El último equipo permanece fijo, los demás rotan
      const homeTeam = match === 0 ? teams[teams.length - 1] : teams[homeTeamIndex];
      const awayTeam = match === 0 ? teams[awayTeamIndex] : teams[teams.length - 1 - match];
      
      // No añadir partidos que involucren al "equipo fantasma"
      if (homeTeam !== null && awayTeam !== null) {
        matches.push({
          home_team_id: homeTeam,
          away_team_id: awayTeam,
          round: round + 1
        });
      }
    }
  }
  
  return matches;
}

// Función para generar partidos para una fase de grupos
function generateGroupMatches(teams: { id: number, group: string }[]) {
  // Agrupar equipos por grupo
  const groupedTeams: Record<string, number[]> = {};
  teams.forEach(team => {
    if (!groupedTeams[team.group]) {
      groupedTeams[team.group] = [];
    }
    groupedTeams[team.group].push(team.id);
  });
  
  // Generar partidos para cada grupo
  let matches = [];
  for (const group in groupedTeams) {
    const groupMatches = generateRoundRobinMatches(groupedTeams[group]);
    // Añadir información del grupo a cada partido
    groupMatches.forEach(match => {
      matches.push({
        ...match,
        group
      });
    });
  }
  
  return matches;
}

export async function POST(request: Request, { params }: { params: { id: string, phaseId: string } }) {
  try {
    const supabase = await createServerSupabaseClient();
    
    // Verificar autenticación y rol de administrador
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single();
    
    if (!userProfile || userProfile.role !== 'ADMIN') {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }
    
    // Obtener información de la fase
    const { data: phase, error: phaseError } = await supabase
      .from('phases')
      .select('*')
      .eq('id', params.phaseId)
      .eq('tournament_id', params.id)
      .single();
    
    if (phaseError || !phase) {
      return NextResponse.json({ error: 'Fase no encontrada' }, { status: 404 });
    }
    
    // Verificar que la fase sea de tipo LIGA o GRUPOS
    if (phase.format !== 'LIGA' && phase.format !== 'GRUPOS') {
      return NextResponse.json(
        { error: 'La generación automática solo está disponible para fases de tipo LIGA o GRUPOS' },
        { status: 400 }
      );
    }
    
    // Obtener equipos asignados a esta fase
    const { data: phaseTeams, error: teamsError } = await supabase
      .from('phase_teams')
      .select('team_id, group')
      .eq('phase_id', params.phaseId);
    
    if (teamsError) {
      return NextResponse.json({ error: 'Error al obtener equipos de la fase' }, { status: 500 });
    }
    
    if (!phaseTeams || phaseTeams.length < 2) {
      return NextResponse.json(
        { error: 'Se necesitan al menos 2 equipos para generar el calendario' },
        { status: 400 }
      );
    }
    
    // Eliminar partidos existentes para esta fase
    const { error: deleteError } = await supabase
      .from('matches')
      .delete()
      .eq('phase_id', params.phaseId);
    
    if (deleteError) {
      return NextResponse.json({ error: 'Error al eliminar partidos existentes' }, { status: 500 });
    }
    
    let matches;
    if (phase.format === 'LIGA') {
      // Para formato LIGA, generar todos contra todos
      const teamIds = phaseTeams.map(pt => pt.team_id);
      matches = generateRoundRobinMatches(teamIds);
    } else {
      // Para formato GRUPOS, generar partidos por grupo
      const teamsWithGroups = phaseTeams.map(pt => ({
        id: pt.team_id,
        group: pt.group || 'A' // Usar 'A' como grupo por defecto si no está especificado
      }));
      matches = generateGroupMatches(teamsWithGroups);
    }
    
    // Insertar los partidos generados
    const matchesToInsert = matches.map(match => ({
      phase_id: parseInt(params.phaseId),
      home_team_id: match.home_team_id,
      away_team_id: match.away_team_id,
      status: 'PROGRAMADO',
      round: match.round,
      group: match.group
    }));
    
    const { error: insertError } = await supabase
      .from('matches')
      .insert(matchesToInsert);
    
    if (insertError) {
      return NextResponse.json({ error: 'Error al insertar partidos' }, { status: 500 });
    }
    
    return NextResponse.json({
      success: true,
      message: `Se generaron ${matchesToInsert.length} partidos para la fase`,
      matches: matchesToInsert
    });
  } catch (error) {
    console.error('Error al generar partidos:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}