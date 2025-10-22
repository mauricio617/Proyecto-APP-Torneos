import { createBrowserClient, createServerClient } from '@supabase/ssr';
import { Database } from '@/types/supabase';

// Estas variables de entorno deben configurarse en un archivo .env.local
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Crear el cliente de Supabase para el navegador
export const supabase = createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);

// Función para obtener el cliente de Supabase en el lado del servidor
export const createServerSupabaseClient = async () => {
  const { cookies } = await import('next/headers');
  const cookieStore = cookies();

  return createServerClient<Database>(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          cookieStore.set(name, value, options);
        },
        remove(name: string, options: any) {
          cookieStore.set(name, '', options);
        },
      },
    }
  );
};