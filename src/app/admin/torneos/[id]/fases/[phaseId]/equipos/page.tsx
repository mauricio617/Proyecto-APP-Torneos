'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import { Database } from '@/types/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/use-toast';
import { Loader2 } from 'lucide-react';

type Team = Database['public']['Tables']['teams']['Row'];
type Phase = Database['public']['Tables']['phases']['Row'];
type PhaseTeam = {
  team_id: number;
  phase_id: number;
  group?: string | null;
};

export default function AssignTeamsPage() {
  const supabase = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const params = useParams();
  const router = useRouter();
  const tournamentId = params.id as string;
  const phaseId = params.phaseId as string;

  const [teams, setTeams] = useState<Team[]>([]);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [assignedTeams, setAssignedTeams] = useState<PhaseTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  // Para fases de grupos
  const [teamGroups, setTeamGroups] = useState<Record<number, string>>({});
  const [availableGroups, setAvailableGroups] = useState<string[]>(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Obtener información de la fase
        const { data: phaseData, error: phaseError } = await supabase
          .from('phases')
          .select('*')
          .eq('id', phaseId)
          .single();

        if (phaseError) throw phaseError;
        setPhase(phaseData);

        // Obtener equipos validados del torneo
        const { data: teamsData, error: teamsError } = await supabase
          .from('teams')
          .select('*')
          .eq('tournament_id', tournamentId)
          .eq('status', 'VALIDADO');

        if (teamsError) throw teamsError;
        setTeams(teamsData || []);

        // Obtener equipos ya asignados a esta fase
        const { data: assignedData, error: assignedError } = await supabase
          .from('phase_teams')
          .select('*')
          .eq('phase_id', phaseId);

        if (assignedError) throw assignedError;
        setAssignedTeams(assignedData || []);

        // Inicializar grupos para equipos ya asignados
        const initialGroups: Record<number, string> = {};
        assignedData?.forEach(item => {
          if (item.group) {
            initialGroups[item.team_id] = item.group;
          }
        });
        setTeamGroups(initialGroups);

        // Configurar grupos disponibles según la configuración de la fase
        if (phaseData && phaseData.format === 'GRUPOS' && phaseData.config) {
          try {
            const config = JSON.parse(phaseData.config);
            if (config.groups && Array.isArray(config.groups)) {
              setAvailableGroups(config.groups);
            }
          } catch (e) {
            console.error('Error parsing phase config:', e);
          }
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        toast({
          title: 'Error',
          description: 'No se pudieron cargar los datos',
          variant: 'destructive',
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [supabase, tournamentId, phaseId]);

  const isTeamAssigned = (teamId: number) => {
    return assignedTeams.some(t => t.team_id === teamId);
  };

  const handleTeamToggle = (teamId: number) => {
    if (isTeamAssigned(teamId)) {
      setAssignedTeams(assignedTeams.filter(t => t.team_id !== teamId));
      // Eliminar el grupo asignado si existe
      const newTeamGroups = { ...teamGroups };
      delete newTeamGroups[teamId];
      setTeamGroups(newTeamGroups);
    } else {
      const newTeam: PhaseTeam = {
        team_id: teamId,
        phase_id: parseInt(phaseId),
      };
      
      // Si es fase de grupos, asignar grupo por defecto
      if (phase?.format === 'GRUPOS') {
        newTeam.group = 'A';
        setTeamGroups({ ...teamGroups, [teamId]: 'A' });
      }
      
      setAssignedTeams([...assignedTeams, newTeam]);
    }
  };

  const handleGroupChange = (teamId: number, group: string) => {
    setTeamGroups({ ...teamGroups, [teamId]: group });
    
    // Actualizar el grupo en assignedTeams
    setAssignedTeams(assignedTeams.map(team => {
      if (team.team_id === teamId) {
        return { ...team, group };
      }
      return team;
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Eliminar asignaciones existentes
      const { error: deleteError } = await supabase
        .from('phase_teams')
        .delete()
        .eq('phase_id', phaseId);

      if (deleteError) throw deleteError;

      // Insertar nuevas asignaciones
      if (assignedTeams.length > 0) {
        const teamsToInsert = assignedTeams.map(team => ({
          team_id: team.team_id,
          phase_id: parseInt(phaseId),
          group: phase?.format === 'GRUPOS' ? teamGroups[team.team_id] || 'A' : null
        }));

        const { error: insertError } = await supabase
          .from('phase_teams')
          .insert(teamsToInsert);

        if (insertError) throw insertError;
      }

      toast({
        title: 'Éxito',
        description: 'Equipos asignados correctamente',
      });

      // Regresar a la página de fases
      router.push(`/admin/torneos/${tournamentId}/fases`);
    } catch (error) {
      console.error('Error saving team assignments:', error);
      toast({
        title: 'Error',
        description: 'No se pudieron guardar las asignaciones',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredTeams = teams.filter(team => 
    team.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const assignedTeamsList = filteredTeams.filter(team => isTeamAssigned(team.id));
  const unassignedTeamsList = filteredTeams.filter(team => !isTeamAssigned(team.id));

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Asignar Equipos a Fase</h1>
        <div className="space-x-2">
          <Button 
            variant="outline" 
            onClick={() => router.push(`/admin/torneos/${tournamentId}/fases`)}
          >
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Guardar Asignaciones
          </Button>
        </div>
      </div>

      {phase && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Fase: {phase.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p><strong>Formato:</strong> {phase.format}</p>
                <p><strong>Orden:</strong> {phase.order}</p>
              </div>
              <div>
                {phase.format === 'GRUPOS' && (
                  <p><strong>Grupos disponibles:</strong> {availableGroups.join(', ')}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="mb-4">
        <Input
          placeholder="Buscar equipos..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-md"
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">Todos ({filteredTeams.length})</TabsTrigger>
          <TabsTrigger value="assigned">Asignados ({assignedTeamsList.length})</TabsTrigger>
          <TabsTrigger value="unassigned">No Asignados ({unassignedTeamsList.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
          <TeamsTable 
            teams={filteredTeams} 
            assignedTeams={assignedTeams} 
            isTeamAssigned={isTeamAssigned} 
            handleTeamToggle={handleTeamToggle} 
            phase={phase} 
            teamGroups={teamGroups} 
            availableGroups={availableGroups} 
            handleGroupChange={handleGroupChange} 
          />
        </TabsContent>

        <TabsContent value="assigned" className="mt-4">
          <TeamsTable 
            teams={assignedTeamsList} 
            assignedTeams={assignedTeams} 
            isTeamAssigned={isTeamAssigned} 
            handleTeamToggle={handleTeamToggle} 
            phase={phase} 
            teamGroups={teamGroups} 
            availableGroups={availableGroups} 
            handleGroupChange={handleGroupChange} 
          />
        </TabsContent>

        <TabsContent value="unassigned" className="mt-4">
          <TeamsTable 
            teams={unassignedTeamsList} 
            assignedTeams={assignedTeams} 
            isTeamAssigned={isTeamAssigned} 
            handleTeamToggle={handleTeamToggle} 
            phase={phase} 
            teamGroups={teamGroups} 
            availableGroups={availableGroups} 
            handleGroupChange={handleGroupChange} 
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TeamsTable({ 
  teams, 
  assignedTeams, 
  isTeamAssigned, 
  handleTeamToggle, 
  phase, 
  teamGroups, 
  availableGroups, 
  handleGroupChange 
}: { 
  teams: Team[], 
  assignedTeams: PhaseTeam[], 
  isTeamAssigned: (teamId: number) => boolean, 
  handleTeamToggle: (teamId: number) => void, 
  phase: Phase | null, 
  teamGroups: Record<number, string>, 
  availableGroups: string[], 
  handleGroupChange: (teamId: number, group: string) => void 
}) {
  if (teams.length === 0) {
    return <p className="text-center py-4">No hay equipos disponibles</p>;
  }

  return (
    <div className="border rounded-md">
      <div className="grid grid-cols-12 gap-4 p-4 font-medium bg-muted">
        <div className="col-span-1">Seleccionar</div>
        <div className="col-span-3">Nombre</div>
        <div className="col-span-3">Delegado</div>
        <div className="col-span-2">Estado</div>
        {phase?.format === 'GRUPOS' && (
          <div className="col-span-3">Grupo</div>
        )}
      </div>
      <Separator />
      {teams.map((team) => (
        <div key={team.id} className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-muted/50">
          <div className="col-span-1">
            <Checkbox
              checked={isTeamAssigned(team.id)}
              onCheckedChange={() => handleTeamToggle(team.id)}
            />
          </div>
          <div className="col-span-3">{team.name}</div>
          <div className="col-span-3">{team.delegate_name}</div>
          <div className="col-span-2">
            <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-800">
              {team.status}
            </span>
          </div>
          {phase?.format === 'GRUPOS' && isTeamAssigned(team.id) && (
            <div className="col-span-3">
              <Select
                value={teamGroups[team.id] || 'A'}
                onValueChange={(value) => handleGroupChange(team.id, value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Seleccionar grupo" />
                </SelectTrigger>
                <SelectContent>
                  {availableGroups.map((group) => (
                    <SelectItem key={group} value={group}>
                      Grupo {group}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {phase?.format === 'GRUPOS' && !isTeamAssigned(team.id) && (
            <div className="col-span-3">-</div>
          )}
        </div>
      ))}
    </div>
  );
}