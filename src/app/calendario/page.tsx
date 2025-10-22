import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { Database } from '@/types/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export const dynamic = 'force-dynamic';

type Match = Database['public']['Tables']['matches']['Row'] & {
  home_team: { name: string; logo_url: string | null } | null;
  away_team: { name: string; logo_url: string | null } | null;
};

type Phase = Database['public']['Tables']['phases']['Row'] & {
  matches: Match[];
};

type Tournament = Database['public']['Tables']['tournaments']['Row'] & {
  phases: Phase[];
};

export default async function CalendarPage() {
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
  const tournamentsWithPhases: Tournament[] = [];
  
  if (tournaments) {
    for (const tournament of tournaments) {
      // Obtener fases del torneo
      const { data: phases } = await supabase
        .from('phases')
        .select('id, name, format, order')
        .eq('tournament_id', tournament.id)
        .order('order');
      
      const phasesWithMatches: Phase[] = [];
      
      if (phases) {
        for (const phase of phases) {
          // Obtener partidos de la fase
          const { data: matches } = await supabase
            .from('matches')
            .select(`
              id, phase_id, home_team_id, away_team_id, 
              home_score, away_score, date, time, location, status, round, group,
              home_team:home_team_id(name, logo_url),
              away_team:away_team_id(name, logo_url)
            `)
            .eq('phase_id', phase.id)
            .order('round')
            .order('date')
            .order('time');
          
          phasesWithMatches.push({
            ...phase,
            matches: matches || []
          });
        }
      }
      
      tournamentsWithPhases.push({
        ...tournament,
        phases: phasesWithMatches
      });
    }
  }
  
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Calendario de Partidos</h1>
      
      {tournamentsWithPhases.length > 0 ? (
        <Tabs defaultValue={tournamentsWithPhases[0]?.id.toString()}>
          <TabsList className="mb-4">
            {tournamentsWithPhases.map((tournament) => (
              <TabsTrigger key={tournament.id} value={tournament.id.toString()}>
                {tournament.name} {tournament.year}
              </TabsTrigger>
            ))}
          </TabsList>
          
          {tournamentsWithPhases.map((tournament) => (
            <TabsContent key={tournament.id} value={tournament.id.toString()}>
              {tournament.phases.length > 0 ? (
                tournament.phases.map((phase) => (
                  <Card key={phase.id} className="mb-6">
                    <CardHeader>
                      <CardTitle>{phase.name}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {phase.matches.length > 0 ? (
                        <MatchesList 
                          matches={phase.matches} 
                          format={phase.format} 
                        />
                      ) : (
                        <p className="text-center py-4 text-muted-foreground">
                          No hay partidos programados para esta fase
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))
              ) : (
                <p className="text-center py-4 text-muted-foreground">
                  No hay fases configuradas para este torneo
                </p>
              )}
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <p className="text-center py-12 text-xl text-muted-foreground">
          No hay torneos activos con calendario
        </p>
      )}
    </div>
  );
}

function MatchesList({ matches, format }: { matches: Match[], format: string }) {
  // Agrupar partidos por ronda
  const matchesByRound: Record<number, Match[]> = {};
  matches.forEach(match => {
    const round = match.round || 0;
    if (!matchesByRound[round]) {
      matchesByRound[round] = [];
    }
    matchesByRound[round].push(match);
  });
  
  // Si es formato de grupos, también agrupar por grupo
  const matchesByGroup: Record<string, Match[]> = {};
  if (format === 'GRUPOS') {
    matches.forEach(match => {
      const group = match.group || 'Sin grupo';
      if (!matchesByGroup[group]) {
        matchesByGroup[group] = [];
      }
      matchesByGroup[group].push(match);
    });
  }
  
  return (
    <div>
      {format === 'GRUPOS' ? (
        // Mostrar partidos agrupados por grupo
        Object.entries(matchesByGroup).map(([group, groupMatches]) => (
          <div key={group} className="mb-6">
            <h3 className="text-lg font-semibold mb-3">Grupo {group}</h3>
            {renderMatchesByRound(groupMatches)}
          </div>
        ))
      ) : (
        // Mostrar partidos agrupados por ronda
        renderMatchesByRound(matches)
      )}
    </div>
  );
}

function renderMatchesByRound(matches: Match[]) {
  // Agrupar partidos por ronda
  const matchesByRound: Record<number, Match[]> = {};
  matches.forEach(match => {
    const round = match.round || 0;
    if (!matchesByRound[round]) {
      matchesByRound[round] = [];
    }
    matchesByRound[round].push(match);
  });
  
  return (
    <>
      {Object.entries(matchesByRound).map(([round, roundMatches]) => (
        <div key={round} className="mb-4">
          <h4 className="text-md font-medium mb-2">Jornada {round}</h4>
          <div className="space-y-2">
            {roundMatches.map(match => (
              <div key={match.id} className="border rounded-md p-3 hover:bg-muted/50">
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <TeamDisplay team={match.home_team} />
                  </div>
                  
                  <div className="text-center">
                    <div className="font-semibold">
                      {match.status === 'FINALIZADO' ? (
                        <span>
                          {match.home_score} - {match.away_score}
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-1 rounded bg-muted">
                          {match.status === 'PROGRAMADO' ? 'vs' : match.status}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {match.date && formatMatchDate(match.date)}
                      {match.time && ` - ${match.time}`}
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <TeamDisplay team={match.away_team} isAway />
                  </div>
                </div>
                
                {match.location && (
                  <div className="text-xs text-muted-foreground mt-2 text-center">
                    Lugar: {match.location}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

function TeamDisplay({ 
  team, 
  isAway = false 
}: { 
  team: { name: string; logo_url: string | null } | null;
  isAway?: boolean;
}) {
  if (!team) return <span>Equipo no asignado</span>;
  
  return (
    <div className={`flex items-center ${isAway ? 'flex-row-reverse' : 'flex-row'}`}>
      <div className={`${isAway ? 'ml-2' : 'mr-2'}`}>
        {team.logo_url ? (
          <img 
            src={team.logo_url} 
            alt={`Logo de ${team.name}`} 
            className="h-6 w-6 object-contain" 
          />
        ) : (
          <div className="h-6 w-6 bg-muted flex items-center justify-center rounded-full">
            <span className="text-xs font-bold">{team.name.charAt(0)}</span>
          </div>
        )}
      </div>
      <span className="font-medium">{team.name}</span>
    </div>
  );
}

function formatMatchDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return format(date, 'dd MMM yyyy', { locale: es });
  } catch (e) {
    return dateStr;
  }
}