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
  team_id: z.string().uuid('Debes seleccionar un equipo válido'),
  jersey_number: z.number()
    .int('El número de camiseta debe ser un número entero')
    .min(1, 'El número de camiseta debe ser entre 1 y 20')
    .max(20, 'El número de camiseta debe ser entre 1 y 20')
    .refine(val => val >= 1 && val <= 20, {
      message: 'El número de camiseta debe estar entre 1 y 20',
    }),
  photo: z.instanceof(File).optional(),
  documents: z.array(z.instanceof(File)).optional(),
});

type PlayerFormValues = z.infer<typeof playerSchema>;

export default function CreatePlayerPage() {
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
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
    defaultValues: {
      documents: [],
    },
  });

  const selectedTeam = watch('team_id');
  const selectedJerseyNumber = watch('jersey_number');

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        setUserId(session.user.id);
        fetchTeams(session.user.id);
      }
    };

    getSession();
  }, []);
  
  // Efecto para cargar los números de camiseta usados cuando se selecciona un equipo
  useEffect(() => {
    if (selectedTeam) {
      fetchUsedJerseyNumbers(selectedTeam);
    }
  }, [selectedTeam]);

  const fetchTeams = async (userId: string) => {
    setLoading(true);
    try {
      // Obtener equipos donde el usuario es delegado
      const { data, error } = await supabase
        .from('teams')
        .select('*')
        .eq('delegate_id', userId);

      if (error) throw error;
      setTeams(data || []);

      // Si solo hay un equipo, seleccionarlo automáticamente
      if (data && data.length === 1) {
        setValue('team_id', data[0].id);
      }
    } catch (error) {
      console.error('Error al obtener equipos:', error);
    } finally {
      setLoading(false);
    }
  };
  
  // Función para obtener los números de camiseta ya utilizados en el equipo
  const fetchUsedJerseyNumbers = async (teamId: string) => {
    try {
      const { data, error } = await supabase
        .from('players')
        .select('jersey_number')
        .eq('team_id', teamId);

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

  const handleDocumentsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...filesArray]);
      setValue('documents', [...selectedFiles, ...filesArray]);
    }
  };

  const removeDocument = (index: number) => {
    const updatedFiles = [...selectedFiles];
    updatedFiles.splice(index, 1);
    setSelectedFiles(updatedFiles);
    setValue('documents', updatedFiles);
  };

  const onSubmit = async (data: PlayerFormValues) => {
    setSubmitting(true);
    setError(null);

    try {
      // 1. Verificar cuotas de jugadores por tipo
      const { data: existingPlayers, error: countError } = await supabase
        .from('players')
        .select('player_type, birth_date')
        .eq('team_id', data.team_id);

      if (countError) throw countError;

      // Contar jugadores por tipo
      const playerCounts = {
        DOCENTE: 0,
        EXTERNO: 0,
        EXTERNO_MAYOR: 0, // Externos mayores de 26 años
      };

      existingPlayers?.forEach(player => {
        if (player.player_type === 'DOCENTE') {
          playerCounts.DOCENTE++;
        }
        if (player.player_type === 'EXTERNO') {
          playerCounts.EXTERNO++;
          
          // Calcular edad
          const birthDate = new Date(player.birth_date);
          const today = new Date();
          let age = today.getFullYear() - birthDate.getFullYear();
          const monthDiff = today.getMonth() - birthDate.getMonth();
          
          if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
          }
          
          if (age >= 26) {
            playerCounts.EXTERNO_MAYOR++;
          }
        }
      });

      // Verificar si el nuevo jugador excede las cuotas
      if (data.player_type === 'DOCENTE' && playerCounts.DOCENTE >= 2) {
        throw new Error('No se pueden registrar más de 2 docentes por equipo');
      }

      if (data.player_type === 'EXTERNO') {
        // Calcular edad del nuevo jugador
        const birthDate = data.birth_date;
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        
        if (age >= 26 && playerCounts.EXTERNO_MAYOR >= 3) {
          throw new Error('No se pueden registrar más de 3 jugadores externos mayores de 26 años');
        }
      }

      // Verificar si el número de camiseta ya está en uso
      if (usedJerseyNumbers.includes(data.jersey_number)) {
        throw new Error(`El número de camiseta ${data.jersey_number} ya está en uso en este equipo`);
      }
      
      // 2. Insertar jugador en la base de datos
      const { data: player, error: insertError } = await supabase
        .from('players')
        .insert([
          {
            full_name: data.full_name,
            document_id: data.document_id,
            birth_date: data.birth_date.toISOString().split('T')[0],
            player_type: data.player_type,
            team_id: data.team_id,
            jersey_number: data.jersey_number,
            status: 'PENDIENTE',
          },
        ])
        .select();

      if (insertError) throw insertError;

      const playerId = player[0].id;

      // 3. Subir foto si existe
      if (data.photo) {
        const photoPath = `players/${playerId}/photo`;
        const { error: uploadError } = await supabase.storage
          .from('players')
          .upload(photoPath, data.photo);

        if (uploadError) throw uploadError;

        // Actualizar la URL de la foto en el jugador
        const { data: publicUrl } = supabase.storage
          .from('players')
          .getPublicUrl(photoPath);

        await supabase
          .from('players')
          .update({ photo_url: publicUrl.publicUrl })
          .eq('id', playerId);
      }

      // 4. Subir documentos si existen
      if (data.documents && data.documents.length > 0) {
        for (let i = 0; i < data.documents.length; i++) {
          const file = data.documents[i];
          const filePath = `documents/${playerId}/${file.name}`;
          
          const { error: uploadError } = await supabase.storage
            .from('documents')
            .upload(filePath, file);

          if (uploadError) throw uploadError;

          // Obtener URL pública del documento
          const { data: publicUrl } = supabase.storage
            .from('documents')
            .getPublicUrl(filePath);

          // Registrar documento en la tabla documents
          await supabase.from('documents').insert([
            {
              player_id: playerId,
              file_name: file.name,
              file_type: file.type,
              file_url: publicUrl.publicUrl,
            },
          ]);
        }
      }

      setSuccess(true);
      setTimeout(() => {
        router.push(`/delegado/equipos/${data.team_id}`);
      }, 2000);
    } catch (error: any) {
      console.error('Error al registrar jugador:', error);
      setError(error.message || 'Error al registrar jugador');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Registrar Nuevo Jugador</h1>
        
        <div className="mt-6">
          <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg p-6">
            {error && (
              <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6">
                <p className="text-red-700">{error}</p>
              </div>
            )}
            
            {success && (
              <div className="bg-green-50 border-l-4 border-green-500 p-4 mb-6">
                <p className="text-green-700">Jugador registrado con éxito. Redirigiendo...</p>
              </div>
            )}
            
            {loading ? (
              <div className="animate-pulse flex space-x-4">
                <div className="flex-1 space-y-6 py-1">
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="h-4 bg-gray-200 rounded col-span-2"></div>
                      <div className="h-4 bg-gray-200 rounded col-span-1"></div>
                    </div>
                    <div className="h-4 bg-gray-200 rounded"></div>
                  </div>
                </div>
              </div>
            ) : teams.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-gray-500 dark:text-gray-400">No tienes equipos registrados.</p>
                <p className="mt-2 text-gray-500 dark:text-gray-400">
                  <a href="/delegado/equipos/crear" className="text-blue-600 hover:text-blue-800 dark:text-blue-400">
                    Crea un equipo primero
                  </a> para poder registrar jugadores.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                {/* Selección de equipo */}
                <div className="space-y-2">
                  <label htmlFor="team_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Equipo
                  </label>
                  <Controller
                    name="team_id"
                    control={control}
                    render={({ field }) => (
                      <Select 
                        onValueChange={field.onChange} 
                        defaultValue={field.value}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Selecciona un equipo" />
                        </SelectTrigger>
                        <SelectContent>
                          {teams.map((team) => (
                            <SelectItem key={team.id} value={team.id}>
                              {team.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.team_id && (
                    <p className="text-sm text-red-600">{errors.team_id.message}</p>
                  )}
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
                  {selectedTeam && usedJerseyNumbers.length > 0 && (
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
                        <button
                          type="button"
                          className="absolute top-0 right-0 bg-red-500 text-white rounded-full p-1"
                          onClick={() => {
                            setPhotoPreview(null);
                            setValue('photo', undefined);
                          }}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ) : (
                      <div className="flex justify-center items-center w-full">
                        <label className="flex flex-col justify-center items-center w-full h-32 bg-gray-50 rounded-lg border-2 border-gray-300 border-dashed cursor-pointer dark:hover:bg-gray-800 dark:bg-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:hover:border-gray-500">
                          <div className="flex flex-col justify-center items-center pt-5 pb-6">
                            <svg className="mb-3 w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
                            </svg>
                            <p className="mb-2 text-sm text-gray-500 dark:text-gray-400"><span className="font-semibold">Haz clic para subir</span> o arrastra y suelta</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">SVG, PNG, JPG o GIF</p>
                          </div>
                          <input 
                            id="photo" 
                            type="file" 
                            className="hidden" 
                            accept="image/*"
                            onChange={handlePhotoChange}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                {/* Documentos */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Documentos (PDF, imágenes)
                  </label>
                  <div className="mt-1">
                    <div className="flex justify-center items-center w-full">
                      <label className="flex flex-col justify-center items-center w-full h-32 bg-gray-50 rounded-lg border-2 border-gray-300 border-dashed cursor-pointer dark:hover:bg-gray-800 dark:bg-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:hover:border-gray-500">
                        <div className="flex flex-col justify-center items-center pt-5 pb-6">
                          <svg className="mb-3 w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
                          </svg>
                          <p className="mb-2 text-sm text-gray-500 dark:text-gray-400"><span className="font-semibold">Haz clic para subir</span> o arrastra y suelta</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">PDF, PNG, JPG</p>
                        </div>
                        <input 
                          id="documents" 
                          type="file" 
                          className="hidden" 
                          accept=".pdf,image/*"
                          multiple
                          onChange={handleDocumentsChange}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Lista de archivos seleccionados */}
                  {selectedFiles.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Archivos seleccionados:</h4>
                      <ul className="space-y-2">
                        {selectedFiles.map((file, index) => (
                          <li key={index} className="flex justify-between items-center p-2 bg-gray-50 dark:bg-gray-700 rounded">
                            <span className="text-sm truncate max-w-xs">{file.name}</span>
                            <button
                              type="button"
                              onClick={() => removeDocument(index)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div>
                  <Button
                    type="submit"
                    disabled={submitting || success}
                    className="w-full"
                  >
                    {submitting ? 'Registrando...' : 'Registrar Jugador'}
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