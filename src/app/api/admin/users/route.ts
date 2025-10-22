import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase';
import { Database } from '@/types/supabase';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password, fullName, role } = body as { email: string; password: string; fullName: string; role: 'ADMIN' | 'DELEGADO' | 'PUBLICO' };

    if (!email || !password || !fullName) {
      return NextResponse.json({ message: 'Faltan parámetros obligatorios' }, { status: 400 });
    }

    if (role && !['ADMIN', 'DELEGADO', 'PUBLICO'].includes(role)) {
      return NextResponse.json({ message: 'Rol inválido' }, { status: 400 });
    }

    const supabaseServer = await createServerSupabaseClient();

    // Verificar sesión y rol ADMIN del solicitante
    const { data: { session } } = await supabaseServer.auth.getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ message: 'No autenticado' }, { status: 401 });
    }

    const { data: adminProfile, error: adminProfileError } = await supabaseServer
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single();

    if (adminProfileError) {
      return NextResponse.json({ message: 'Error verificando rol' }, { status: 500 });
    }

    if (adminProfile?.role !== 'ADMIN') {
      return NextResponse.json({ message: 'Acceso denegado' }, { status: 403 });
    }

    // Crear cliente de servicio (server-only)
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (!serviceKey || !supabaseUrl) {
      return NextResponse.json({ message: 'Falta configuración del servidor (SUPABASE_SERVICE_ROLE_KEY o URL)' }, { status: 500 });
    }

    const serviceClient = createClient<Database>(supabaseUrl, serviceKey);

    // Crear usuario en Auth confirmado
    const { data: authData, error: authError } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (authError) {
      return NextResponse.json({ message: authError.message }, { status: 400 });
    }

    if (!authData.user) {
      return NextResponse.json({ message: 'No se pudo crear el usuario' }, { status: 500 });
    }

    // Crear perfil asociado
    const { error: profileError } = await serviceClient.from('profiles').insert([
      {
        id: authData.user.id,
        full_name: fullName,
        role: role || 'DELEGADO',
      },
    ]);

    if (profileError) {
      return NextResponse.json({ message: profileError.message }, { status: 400 });
    }

    return NextResponse.json({ id: authData.user.id }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ message: err?.message || 'Error inesperado' }, { status: 500 });
  }
}