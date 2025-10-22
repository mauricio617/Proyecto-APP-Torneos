import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { Database } from '@/types/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function TeamsPage() {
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
  
  // Obtener todos los torneos activos
  const { data: tournaments } = await supabase
    .from('tournaments')
    .select('id, name, year')
    .eq('status', 'ACTIVO');
  
  // Obtener todos los equipos validados
  const { data: teams } = await supabase
    .from('teams')
    .select(`
      id, 
      name, 
      logo_url, 
      delegate_name, 
      tournament_id,
      tournaments(name, year)
    `)
    .eq('status', 'VALIDADO');
  
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Equipos Participantes</h1>
      
      {tournaments?.map((tournament) => {
        // Filtrar equipos por torneo
        const tournamentTeams = teams?.filter(team => team.tournament_id === tournament.id) || [];
        
        if (tournamentTeams.length === 0) return null;
        
        return (
          <div key={tournament.id} className="mb-8">
            <h2 className="text-2xl font-semibold mb-4">{tournament.name} {tournament.year}</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {tournamentTeams.map((team) => (
                <Link href={`/equipos/${team.id}`} key={team.id}>
                  <Card className="h-full hover:shadow-md transition-shadow cursor-pointer">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">{team.name}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-center mb-4">
                        {team.logo_url ? (
                          <img 
                            src={team.logo_url} 
                            alt={`Logo de ${team.name}`} 
                            className="h-24 w-24 object-contain" 
                          />
                        ) : (
                          <div className="h-24 w-24 bg-muted flex items-center justify-center rounded-full">
                            <span className="text-2xl font-bold">{team.name.charAt(0)}</span>
                          </div>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">Delegado: {team.delegate_name}</p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
      
      {!tournaments?.length || !teams?.length ? (
        <div className="text-center py-12">
          <p className="text-xl text-muted-foreground">No hay equipos disponibles</p>
        </div>
      ) : null}
    </div>
  );
}