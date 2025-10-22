import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Database } from '@/types/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function TeamDetailsPage({ params }: { params: { id: string } }) {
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
  
  // Obtener información del equipo
  const { data: team, error } = await supabase
    .from('teams')
    .select(`
      id, 
      name, 
      logo_url, 
      delegate_name,
      tournaments(name, year)
    `)
    .eq('id', params.id)
    .eq('status', 'VALIDADO')
    .single();
  
  if (error || !team) {
    return notFound();
  }
  
  // Obtener jugadores validados del equipo
  const { data: players } = await supabase
    .from('players')
    .select(`
      id,
      full_name,
      document_id,
      birth_date,
      photo_url,
      player_type,
      jersey_number
    `)
    .eq('team_id', params.id)
    .eq('status', 'VALIDADO')
    .order('jersey_number');
  
  return (
    <div className="container mx-auto py-8">
      <Link href="/equipos" className="flex items-center text-sm mb-6 hover:underline">
        <ChevronLeft className="h-4 w-4 mr-1" />
        Volver a equipos
      </Link>
      
      <div className="flex flex-col md:flex-row md:items-center gap-6 mb-8">
        <div className="flex-shrink-0">
          {team.logo_url ? (
            <img 
              src={team.logo_url} 
              alt={`Logo de ${team.name}`} 
              className="h-32 w-32 object-contain" 
            />
          ) : (
            <div className="h-32 w-32 bg-muted flex items-center justify-center rounded-full">
              <span className="text-4xl font-bold">{team.name.charAt(0)}</span>
            </div>
          )}
        </div>
        
        <div>
          <h1 className="text-3xl font-bold">{team.name}</h1>
          <p className="text-lg text-muted-foreground">
            {team.tournaments?.name} {team.tournaments?.year}
          </p>
          <p className="mt-2">Delegado: {team.delegate_name}</p>
        </div>
      </div>
      
      <h2 className="text-2xl font-semibold mb-4">Plantilla de Jugadores</h2>
      
      {players && players.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {players.map((player) => (
            <Card key={player.id} className="overflow-hidden">
              <div className="flex">
                <div className="p-4 flex-shrink-0">
                  <Avatar className="h-20 w-20">
                    <AvatarImage src={player.photo_url || ''} alt={player.full_name} />
                    <AvatarFallback>{player.full_name.charAt(0)}</AvatarFallback>
                  </Avatar>
                </div>
                
                <CardContent className="pt-4 pl-0 flex-grow">
                  <div className="flex justify-between items-start">
                    <h3 className="font-semibold text-lg">{player.full_name}</h3>
                    {player.jersey_number && (
                      <div className="bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center font-bold">
                        {player.jersey_number}
                      </div>
                    )}
                  </div>
                  
                  <div className="mt-2 space-y-1">
                    <p className="text-sm">DNI: {player.document_id}</p>
                    <p className="text-sm">
                      Edad: {calculateAge(player.birth_date)} años
                    </p>
                    <div className="mt-2">
                      <Badge variant={getPlayerTypeBadgeVariant(player.player_type)}>
                        {getPlayerTypeLabel(player.player_type)}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-xl text-muted-foreground">Este equipo no tiene jugadores validados</p>
        </div>
      )}
    </div>
  );
}

// Función para calcular la edad a partir de la fecha de nacimiento
function calculateAge(birthDateStr: string | null): number {
  if (!birthDateStr) return 0;
  
  const birthDate = new Date(birthDateStr);
  const today = new Date();
  
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
}

// Función para obtener la etiqueta del tipo de jugador
function getPlayerTypeLabel(playerType: string | null): string {
  switch (playerType) {
    case 'ALUMNO': return 'Alumno';
    case 'DOCENTE': return 'Docente';
    case 'EXTERNO': return 'Externo';
    default: return 'Desconocido';
  }
}

// Función para obtener la variante del badge según el tipo de jugador
function getPlayerTypeBadgeVariant(playerType: string | null): 'default' | 'secondary' | 'outline' {
  switch (playerType) {
    case 'ALUMNO': return 'default';
    case 'DOCENTE': return 'secondary';
    case 'EXTERNO': return 'outline';
    default: return 'default';
  }
}