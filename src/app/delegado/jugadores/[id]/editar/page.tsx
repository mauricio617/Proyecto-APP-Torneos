'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

// Definir los tipos de jugadores según el reglamento
const playerTypes = [
  'ESTUDIANTE',
  'DOCENTE',
  'ADMINISTRATIVO',
  'EGRESADO',
  'EXTERNO'
] as const;

// Esquema de validación con Zod
const playerSchema = z.object({
  full_name: z.string().min(3, 'El nombre completo es requerido'),
  document_id: z.string().min(5, 'La cédula debe tener al menos 5 caracteres'),
  birth_date: z.date({
    required_error: 'La fecha de nacimiento es requerida',
  }),
  player_type: z.enum(playerTypes, {
    required_error: 'El tipo de jugador es requerido',
  }),
  jersey_number: z.number()
    .int('El número de camiseta debe ser un número entero')
    .min(1, 'El número de camiseta debe ser entre 1 y 20')
    .max(20, 'El número de camiseta debe ser entre 1 y 20')
    .refine(val => val >= 1 && val <= 20, {
      message: 'El número de camiseta debe estar entre 1 y 20',
    }),
  photo: z.instanceof(File).optional(),
});

type PlayerFormValues = z.infer<typeof playerSchema>;

export default function EditPlayerPage({ params }: { params: { id: string } }) {
  const [player, setPlayer] = useState<any>(null);
  const [team, setTeam] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [usedJerseyNumbers, setUsedJerseyNumbers] = useState<number[]>([]);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PlayerFormValues>({
    resolver: zodResolver(playerSchema),
  });

  const selectedJerseyNumber = watch('jersey_number');

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        setUserId(session.user.id);
        fetchPlayerDetails(session.user.id);
      } else {
        setError('Debes iniciar sesión para ver esta página');
        setLoading(false);
      }
    };

    getSession();
  }, [params.id]);

  const fetchPlayerDetails = async (userId: string) => {
    try {
      // Obtener detalles del jugador
      const { data: playerData, error: playerError } = await supabase
        .from('players')
        .select('*, teams(*)')
        .eq('id', params.id)
        .single();

      if (playerError) throw playerError;

      // Verificar que el usuario sea el delegado del equipo
      if (playerData.teams.delegate_id !== userId) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', userId)
          .single();

        if (profile?.role !== 'ADMIN') {
          setError('No tienes permiso para editar este jugador');
          setLoading(false);
          return;
        }
      }

      setPlayer(playerData);
      setTeam(playerData.teams);
      setPhotoPreview(playerData.photo_url || null);

      // Establecer valores iniciales del formulario
      setValue('full_name', playerData.full_name);
      setValue('document_id', playerData.document_id);
      setValue('birth_date', new Date(playerData.birth_date));
      setValue('player_type', playerData.player_type);
      setValue('jersey_number', playerData.jersey_number);

      // Cargar números de camiseta usados
      fetchUsedJerseyNumbers(playerData.team_id, playerData.id);
    } catch (error: any) {
      console.error('Error al obtener detalles del jugador:', error);
      setError(error.message || 'Error al cargar los datos del jugador');
    } finally {
      setLoading(false);
    }
  };

  // Función para obtener los números de camiseta ya utilizados en el equipo
  const fetchUsedJerseyNumbers = async (teamId: string, playerId: string) => {
    try {
      const { data, error } = await supabase
        .from('players')
        .select('jersey_number')
        .eq('team_id', teamId)
        .neq('id', playerId); // Excluir el jugador actual

      if (error) throw error;
      
      const usedNumbers = data
        .filter(player => player.jersey_number !== null)
        .map(player => player.jersey_number);
      
      setUsedJerseyNumbers(usedNumbers);
    } catch (error) {
      console.error('Error al obtener números de camiseta:', error);
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setValue('photo', file);
      
      // Crear una URL para previsualizar la imagen
      const reader = new FileReader();
      reader.onload = (event) => {
        setPhotoPreview(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const onSubmit = async (data: PlayerFormValues) => {
    setSubmitting(true);
    setError(null);

    try {
      // Verificar si el número de camiseta ya está en uso
      if (data.jersey_number !== player.jersey_number && usedJerseyNumbers.includes(data.jersey_number)) {
        throw new Error(`El número de camiseta ${data.jersey_number} ya está en uso en este equipo`);
      }
      
      // 1. Actualizar jugador en la base de datos
      const updateData: any = {
        full_name: data.full_name,
        document_id: data.document_id,
        birth_date: data.birth_date.toISOString().split('T')[0],
        player_type: data.player_type,
        jersey_number: data.jersey_number,
      };

      const { error: updateError } = await supabase
        .from('players')
        .update(updateData)
        .eq('id', params.id);

      if (updateError) throw updateError;

      // 2. Subir foto si existe
      if (data.photo) {
        const photoPath = `players/${params.id}/photo`;
        const { error: uploadError } = await supabase.storage
          .from('players')
          .upload(photoPath, data.photo, { upsert: true });

        if (uploadError) throw uploadError;

        // Actualizar la URL de la foto en el jugador
        const { data: publicUrl } = supabase.storage
          .from('players')
          .getPublicUrl(photoPath);

        await supabase
          .from('players')
          .update({ photo_url: publicUrl.publicUrl })
          .eq('id', params.id);
      }

      setSuccess(true);
      setTimeout(() => {
        router.push(`/delegado/equipos/${player.team_id}`);
      }, 2000);
    } catch (error: any) {
      console.error('Error al actualizar jugador:', error);
      setError(error.message || 'Error al actualizar jugador');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse flex space-x-4">
            <div className="flex-1 space-y-6 py-1">
              <div className="h-4 bg-gray-200 rounded"></div>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-4">
                  <div className="h-4 bg-gray-200 rounded col-span-2"></div>
                  <div className="h-4 bg-gray-200 rounded col-span-1"></div>
                </div>
                <div className="h-4 bg-gray-200 rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-red-50 border-l-4 border-red-400 p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Editar Jugador</h1>
          <Link 
            href={`/delegado/equipos/${player?.team_id}`}
            className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Volver
          </Link>
        </div>

        <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            {success ? (
              <div className="bg-green-50 border-l-4 border-green-400 p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-green-700">Jugador actualizado correctamente. Redirigiendo...</p>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                {/* Equipo (solo mostrar, no editable) */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Equipo
                  </label>
                  <div className="px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-500">
                    {team?.name}
                  </div>
                </div>

                {/* Nombre completo */}
                <div className="space-y-2">
                  <label htmlFor="full_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Nombre completo
                  </label>
                  <Input
                    id="full_name"
                    {...register('full_name')}
                    className={cn(errors.full_name && 'border-red-500')}
                  />
                  {errors.full_name && (
                    <p className="text-sm text-red-600">{errors.full_name.message}</p>
                  )}
                </div>

                {/* Cédula */}
                <div className="space-y-2">
                  <label htmlFor="document_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Cédula
                  </label>
                  <Input
                    id="document_id"
                    {...register('document_id')}
                    className={cn(errors.document_id && 'border-red-500')}
                  />
                  {errors.document_id && (
                    <p className="text-sm text-red-600">{errors.document_id.message}</p>
                  )}
                </div>

                {/* Fecha de nacimiento */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Fecha de nacimiento
                  </label>
                  <Controller
                    name="birth_date"
                    control={control}
                    render={({ field }) => (
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !field.value && "text-muted-foreground",
                              errors.birth_date && "border-red-500"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {field.value ? (
                              format(field.value, "PPP", { locale: es })
                            ) : (
                              <span>Selecciona una fecha</span>
                            )}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date > new Date() || date < new Date("1940-01-01")
                            }
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    )}
                  />
                  {errors.birth_date && (
                    <p className="text-sm text-red-600">{errors.birth_date.message}</p>
                  )}
                </div>

                {/* Tipo de jugador */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Tipo de jugador
                  </label>
                  <Controller
                    name="player_type"
                    control={control}
                    render={({ field }) => (
                      <Select 
                        onValueChange={field.onChange} 
                        defaultValue={field.value}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Selecciona un tipo" />
                        </SelectTrigger>
                        <SelectContent>
                          {playerTypes.map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.player_type && (
                    <p className="text-sm text-red-600">{errors.player_type.message}</p>
                  )}
                </div>
                
                {/* Número de camiseta */}
                <div className="space-y-2">
                  <label htmlFor="jersey_number" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Número de camiseta (1-20)
                  </label>
                  <Controller
                    name="jersey_number"
                    control={control}
                    render={({ field }) => (
                      <Input
                        id="jersey_number"
                        type="number"
                        min="1"
                        max="20"
                        onChange={(e) => field.onChange(parseInt(e.target.value, 10))}
                        value={field.value || ''}
                        className={cn(errors.jersey_number && 'border-red-500')}
                      />
                    )}
                  />
                  {errors.jersey_number && (
                    <p className="text-sm text-red-600">{errors.jersey_number.message}</p>
                  )}
                  {usedJerseyNumbers.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Números ya utilizados: {usedJerseyNumbers.sort((a, b) => a - b).join(', ')}
                      </p>
                    </div>
                  )}
                </div>

                {/* Foto */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Foto
                  </label>
                  <div className="mt-1 flex items-center">
                    {photoPreview ? (
                      <div className="relative">
                        <img
                          src={photoPreview}
                          alt="Vista previa"
                          className="h-32 w-32 object-cover rounded-md"
                        />
                      </div>
                    ) : (
                      <div className="h-32 w-32 border-2 border-dashed border-gray-300 rounded-md flex items-center justify-center">
                        <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                    <div className="ml-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => document.getElementById('photo')?.click()}
                      >
                        Cambiar foto
                      </Button>
                      <input
                        id="photo"
                        name="photo"
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        className="sr-only"
                      />
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        JPG, PNG o GIF. Máximo 2MB.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Botón de envío */}
                <div>
                  <Button
                    type="submit"
                    disabled={submitting || success}
                    className="w-full"
                  >
                    {submitting ? 'Actualizando...' : 'Actualizar Jugador'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}