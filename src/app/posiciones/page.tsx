import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { Database } from '@/types/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export const dynamic = 'force-dynamic';

type Team = Database['public']['Tables']['teams']['Row'];
type Phase = Database['public']['Tables']['phases']['Row'];
type Tournament = Database['public']['Tables']['tournaments']['Row'];

type TeamInPhase = {
  team_id: number;
  phase_id: number;
  group?: string | null;
  team: Team;
};

export default async function StandingsPage() {
  const cookieStore = cookies();
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
      },
    }
  );
  
  // Obtener torneos activos
  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('id, name, year, status')
    .eq('status', 'ACTIVO');
  
  // Preparar datos para mostrar
  const tournamentsData: (Tournament & { phases: (Phase & { teams: TeamInPhase[] })[] })[] = [];
  
  if (tournaments) {
    for (const tournament of tournaments) {
      // Obtener fases del torneo de tipo LIGA o GRUPOS
      const { data: phases } = await supabase
        .from('phases')
        .select('id, name, format, order')
        .eq('tournament_id', tournament.id)
        .in('format', ['LIGA', 'GRUPOS'])
        .order('order');
      
      const phasesWithTeams: (Phase & { teams: TeamInPhase[] })[] = [];
      
      if (phases) {
        for (const phase of phases) {
          // Obtener equipos asignados a la fase
          const { data: phaseTeams } = await supabase
            .from('phase_teams')
            .select(`
              team_id, phase_id, group,
              team:team_id(*)
            `)
            .eq('phase_id', phase.id);
          
          phasesWithTeams.push({
            ...phase,
            teams: phaseTeams || []
          });
        }
      }
      
      tournamentsData.push({
        ...tournament,
        phases: phasesWithTeams
      });
    }
  }
  
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Tablas de Posiciones</h1>
      
      {tournamentsData.length > 0 ? (
        <Tabs defaultValue={tournamentsData[0]?.id.toString()}>
          <TabsList className="mb-4">
            {tournamentsData.map((tournament) => (
              <TabsTrigger key={tournament.id} value={tournament.id.toString()}>
                {tournament.name} {tournament.year}
              </TabsTrigger>
            ))}
          </TabsList>
          
          {tournamentsData.map((tournament) => (
            <TabsContent key={tournament.id} value={tournament.id.toString()}>
              {tournament.phases.length > 0 ? (
                tournament.phases.map((phase) => (
                  <Card key={phase.id} className="mb-6">
                    <CardHeader>
                      <CardTitle>{phase.name}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {phase.format === 'LIGA' ? (
                        <StandingsTable teams={phase.teams} />
                      ) : phase.format === 'GRUPOS' ? (
                        <GroupStandings teams={phase.teams} />
                      ) : null}
                    </CardContent>
                  </Card>
                ))
              ) : (
                <p className="text-center py-4 text-muted-foreground">
                  No hay fases de liga o grupos configuradas para este torneo
                </p>
              )}
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <p className="text-center py-12 text-xl text-muted-foreground">
          No hay torneos activos con tablas de posiciones
        </p>
      )}
    </div>
  );
}

function StandingsTable({ teams }: { teams: TeamInPhase[] }) {
  if (!teams.length) {
    return (
      <p className="text-center py-4 text-muted-foreground">
        No hay equipos asignados a esta fase
      </p>
    );
  }
  
  // En una implementación real, aquí se calcularían los puntos, goles, etc.
  // Por ahora, solo mostramos los equipos con datos vacíos
  
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-muted">
            <th className="p-2 text-left">Pos</th>
            <th className="p-2 text-left">Equipo</th>
            <th className="p-2 text-center">PJ</th>
            <th className="p-2 text-center">G</th>
            <th className="p-2 text-center">E</th>
            <th className="p-2 text-center">P</th>
            <th className="p-2 text-center">GF</th>
            <th className="p-2 text-center">GC</th>
            <th className="p-2 text-center">DG</th>
            <th className="p-2 text-center">Pts</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((teamData, index) => (
            <tr key={teamData.team_id} className="border-b hover:bg-muted/50">
              <td className="p-2">{index + 1}</td>
              <td className="p-2">
                <div className="flex items-center space-x-2">
                  {teamData.team.logo_url ? (
                    <img 
                      src={teamData.team.logo_url} 
                      alt={`Logo de ${teamData.team.name}`} 
                      className="h-5 w-5 object-contain" 
                    />
                  ) : (
                    <div className="h-5 w-5 bg-muted flex items-center justify-center rounded-full">
                      <span className="text-xs font-bold">{teamData.team.name.charAt(0)}</span>
                    </div>
                  )}
                  <span>{teamData.team.name}</span>
                </div>
              </td>
              <td className="p-2 text-center">0</td>
              <td className="p-2 text-center">0</td>
              <td className="p-2 text-center">0</td>
              <td className="p-2 text-center">0</td>
              <td className="p-2 text-center">0</td>
              <td className="p-2 text-center">0</td>
              <td className="p-2 text-center">0</td>
              <td className="p-2 text-center font-semibold">0</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GroupStandings({ teams }: { teams: TeamInPhase[] }) {
  if (!teams.length) {
    return (
      <p className="text-center py-4 text-muted-foreground">
        No hay equipos asignados a esta fase
      </p>
    );
  }
  
  // Agrupar equipos por grupo
  const teamsByGroup: Record<string, TeamInPhase[]> = {};
  teams.forEach(team => {
    const group = team.group || 'Sin grupo';
    if (!teamsByGroup[group]) {
      teamsByGroup[group] = [];
    }
    teamsByGroup[group].push(team);
  });
  
  return (
    <div className="space-y-8">
      {Object.entries(teamsByGroup).map(([group, groupTeams]) => (
        <div key={group}>
          <h3 className="text-lg font-semibold mb-3">Grupo {group}</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-muted">
                  <th className="p-2 text-left">Pos</th>
                  <th className="p-2 text-left">Equipo</th>
                  <th className="p-2 text-center">PJ</th>
                  <th className="p-2 text-center">G</th>
                  <th className="p-2 text-center">E</th>
                  <th className="p-2 text-center">P</th>
                  <th className="p-2 text-center">GF</th>
                  <th className="p-2 text-center">GC</th>
                  <th className="p-2 text-center">DG</th>
                  <th className="p-2 text-center">Pts</th>
                </tr>
              </thead>
              <tbody>
                {groupTeams.map((teamData, index) => (
                  <tr key={teamData.team_id} className="border-b hover:bg-muted/50">
                    <td className="p-2">{index + 1}</td>
                    <td className="p-2">
                      <div className="flex items-center space-x-2">
                        {teamData.team.logo_url ? (
                          <img 
                            src={teamData.team.logo_url} 
                            alt={`Logo de ${teamData.team.name}`} 
                            className="h-5 w-5 object-contain" 
                          />
                        ) : (
                          <div className="h-5 w-5 bg-muted flex items-center justify-center rounded-full">
                            <span className="text-xs font-bold">{teamData.team.name.charAt(0)}</span>
                          </div>
                        )}
                        <span>{teamData.team.name}</span>
                      </div>
                    </td>
                    <td className="p-2 text-center">0</td>
                    <td className="p-2 text-center">0</td>
                    <td className="p-2 text-center">0</td>
                    <td className="p-2 text-center">0</td>
                    <td className="p-2 text-center">0</td>
                    <td className="p-2 text-center">0</td>
                    <td className="p-2 text-center">0</td>
                    <td className="p-2 text-center font-semibold">0</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}