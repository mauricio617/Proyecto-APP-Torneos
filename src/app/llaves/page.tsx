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
  team: Team;
};

export default async function BracketsPage() {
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
      // Obtener fases del torneo de tipo ELIMINACION_DIRECTA
      const { data: phases } = await supabase
        .from('phases')
        .select('id, name, format, order, config')
        .eq('tournament_id', tournament.id)
        .eq('format', 'ELIMINACION_DIRECTA')
        .order('order');
      
      const phasesWithTeams: (Phase & { teams: TeamInPhase[] })[] = [];
      
      if (phases) {
        for (const phase of phases) {
          // Obtener equipos asignados a la fase
          const { data: phaseTeams } = await supabase
            .from('phase_teams')
            .select(`
              team_id, phase_id,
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
      <h1 className="text-3xl font-bold mb-6">Llaves de Eliminación</h1>
      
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
                      <BracketDisplay phase={phase} />
                    </CardContent>
                  </Card>
                ))
              ) : (
                <p className="text-center py-4 text-muted-foreground">
                  No hay fases de eliminación directa configuradas para este torneo
                </p>
              )}
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <p className="text-center py-12 text-xl text-muted-foreground">
          No hay torneos activos con llaves de eliminación
        </p>
      )}
    </div>
  );
}

function BracketDisplay({ phase }: { phase: Phase & { teams: TeamInPhase[] } }) {
  // Determinar el número de equipos y rondas
  const numTeams = phase.teams.length;
  let numRounds = 0;
  let teamsInBracket = 0;
  
  if (numTeams > 0) {
    // Calcular el número de equipos en la llave (potencia de 2 más cercana)
    teamsInBracket = 2;
    while (teamsInBracket < numTeams) {
      teamsInBracket *= 2;
    }
    
    // Calcular el número de rondas
    numRounds = Math.log2(teamsInBracket);
  } else {
    // Si no hay equipos, mostrar una estructura vacía con 8 equipos (3 rondas)
    teamsInBracket = 8;
    numRounds = 3;
  }
  
  // Obtener la configuración de la fase si existe
  let bracketConfig = null;
  if (phase.config) {
    try {
      bracketConfig = JSON.parse(phase.config);
    } catch (e) {
      console.error('Error parsing phase config:', e);
    }
  }
  
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[800px] p-4">
        {numTeams > 0 ? (
          <div className="flex justify-center">
            <div className="flex space-x-16">
              {/* Generar las rondas */}
              {Array.from({ length: numRounds }).map((_, roundIndex) => {
                const matchesInRound = teamsInBracket / Math.pow(2, roundIndex + 1);
                const roundName = getRoundName(numRounds, roundIndex);
                
                return (
                  <div key={roundIndex} className="flex flex-col">
                    <h3 className="text-center font-medium mb-4">{roundName}</h3>
                    <div className="flex flex-col justify-around h-full space-y-8">
                      {Array.from({ length: matchesInRound }).map((_, matchIndex) => (
                        <BracketMatch 
                          key={matchIndex} 
                          teams={phase.teams} 
                          roundIndex={roundIndex} 
                          matchIndex={matchIndex} 
                          teamsInBracket={teamsInBracket} 
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-center py-4 text-muted-foreground">
            No hay equipos asignados a esta fase de eliminación
          </p>
        )}
      </div>
    </div>
  );
}

function BracketMatch({ 
  teams, 
  roundIndex, 
  matchIndex, 
  teamsInBracket 
}: { 
  teams: TeamInPhase[], 
  roundIndex: number, 
  matchIndex: number, 
  teamsInBracket: number 
}) {
  // En una implementación real, aquí se buscarían los equipos y resultados reales
  // Por ahora, solo mostramos una estructura vacía
  
  return (
    <div className="border rounded-md p-2 w-48">
      <div className="flex flex-col space-y-2">
        <div className="flex justify-between items-center p-1 border-b">
          <span className="text-sm font-medium">Por definir</span>
          <span className="text-sm">-</span>
        </div>
        <div className="flex justify-between items-center p-1">
          <span className="text-sm font-medium">Por definir</span>
          <span className="text-sm">-</span>
        </div>
      </div>
    </div>
  );
}

function getRoundName(totalRounds: number, roundIndex: number): string {
  const roundsFromFinal = totalRounds - roundIndex - 1;
  
  switch (roundsFromFinal) {
    case 0:
      return 'Final';
    case 1:
      return 'Semifinal';
    case 2:
      return 'Cuartos de Final';
    case 3:
      return 'Octavos de Final';
    case 4:
      return '16vos de Final';
    default:
      return `Ronda ${roundIndex + 1}`;
  }
}