CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; 

-- Tabla de perfiles de usuario, extiende la tabla auth.users de Supabase 
CREATE TABLE profiles ( 
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, 
  full_name TEXT, 
  role TEXT NOT NULL DEFAULT 'PUBLICO' -- Roles: 'ADMIN', 'DELEGADO', 'PUBLICO' 
); 

-- Tabla de Torneos 
CREATE TABLE tournaments ( 
  id SERIAL PRIMARY KEY, 
  name TEXT NOT NULL, 
  year INT NOT NULL, 
  created_at TIMESTAMPTZ DEFAULT NOW() 
); 

-- Tabla de Equipos 
CREATE TABLE teams ( 
  id SERIAL PRIMARY KEY, 
  name TEXT NOT NULL UNIQUE, 
  delegate_id UUID REFERENCES profiles(id), 
  created_at TIMESTAMPTZ DEFAULT NOW() 
); 

-- Tabla de Jugadores 
CREATE TABLE players ( 
  id SERIAL PRIMARY KEY, 
  team_id INT REFERENCES teams(id) ON DELETE CASCADE, 
  full_name TEXT NOT NULL, 
  id_card TEXT NOT NULL UNIQUE, -- Cédula 
  birth_date DATE NOT NULL, 
  jersey_number INT NOT NULL, 
  player_type TEXT NOT NULL, -- 'Habitante', 'Propietario no residente', 'Policia', 'Docente El Dorado', 'Trabajador Fundación' 
  status TEXT NOT NULL DEFAULT 'PENDIENTE', -- 'PENDIENTE', 'VALIDADO', 'RECHAZADO' 
  photo_url TEXT, -- URL a la imagen en Supabase Storage 
  UNIQUE(team_id, jersey_number) -- Número de camiseta único por equipo 
); 

-- Tabla para documentos probatorios 
CREATE TABLE documents ( 
  id SERIAL PRIMARY KEY, 
  player_id INT REFERENCES players(id) ON DELETE CASCADE, 
  document_type TEXT NOT NULL, -- ej. 'Recibo de servicio', 'Certificado laboral' 
  file_url TEXT NOT NULL, -- URL al archivo en Supabase Storage 
  uploaded_at TIMESTAMPTZ DEFAULT NOW() 
); 

-- Tabla de Fases del Torneo 
CREATE TABLE phases ( 
  id SERIAL PRIMARY KEY, 
  tournament_id INT REFERENCES tournaments(id) ON DELETE CASCADE, 
  name TEXT NOT NULL, -- ej. 'Primera Ronda', 'Cuadrangulares' 
  phase_order INT NOT NULL, 
  format TEXT NOT NULL, -- 'LIGA', 'GRUPOS', 'ELIMINACION_DIRECTA' 
  config JSONB, -- Configuración específica del formato, ej. { "num_groups": 4, "qualify": 2 } 
  has_bonus BOOLEAN DEFAULT FALSE -- Para aplicar bonificación (RF-5.8) 
); 

-- Tabla de Partidos 
CREATE TABLE matches ( 
  id SERIAL PRIMARY KEY, 
  phase_id INT REFERENCES phases(id) ON DELETE CASCADE, 
  match_date TIMESTAMPTZ, 
  home_team_id INT REFERENCES teams(id), 
  away_team_id INT REFERENCES teams(id), 
  home_score INT, 
  away_score INT, 
  status TEXT DEFAULT 'PROGRAMADO' -- 'PROGRAMADO', 'FINALIZADO' 
);

-- Políticas de seguridad RLS (Row Level Security)

-- Habilitar RLS en todas las tablas
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;

-- Políticas para profiles
CREATE POLICY "Los usuarios pueden ver todos los perfiles" 
  ON profiles FOR SELECT 
  USING (true);

CREATE POLICY "Los usuarios pueden editar su propio perfil" 
  ON profiles FOR UPDATE 
  USING (auth.uid() = id);

-- Políticas para tournaments
CREATE POLICY "Cualquiera puede ver torneos" 
  ON tournaments FOR SELECT 
  USING (true);

CREATE POLICY "Solo administradores pueden crear/editar torneos" 
  ON tournaments FOR INSERT 
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'ADMIN'));

CREATE POLICY "Solo administradores pueden actualizar torneos" 
  ON tournaments FOR UPDATE 
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'ADMIN'));

-- Políticas para teams
CREATE POLICY "Cualquiera puede ver equipos" 
  ON teams FOR SELECT 
  USING (true);

CREATE POLICY "Solo administradores pueden crear equipos" 
  ON teams FOR INSERT 
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'ADMIN'));

CREATE POLICY "Delegados pueden editar su propio equipo" 
  ON teams FOR UPDATE 
  USING (delegate_id = auth.uid() OR 
         EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'ADMIN'));

-- Políticas para players
CREATE POLICY "Cualquiera puede ver jugadores" 
  ON players FOR SELECT 
  USING (true);

CREATE POLICY "Delegados pueden gestionar jugadores de su equipo" 
  ON players FOR INSERT 
  WITH CHECK (EXISTS (SELECT 1 FROM teams WHERE id = team_id AND delegate_id = auth.uid()) OR 
             EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'ADMIN'));

CREATE POLICY "Delegados pueden actualizar jugadores de su equipo" 
  ON players FOR UPDATE 
  USING (EXISTS (SELECT 1 FROM teams WHERE id = team_id AND delegate_id = auth.uid()) OR 
         EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'ADMIN'));

-- Políticas para documents
CREATE POLICY "Cualquiera puede ver documentos" 
  ON documents FOR SELECT 
  USING (true);

CREATE POLICY "Delegados pueden gestionar documentos de sus jugadores" 
  ON documents FOR INSERT 
  WITH CHECK (EXISTS (SELECT 1 FROM players p JOIN teams t ON p.team_id = t.id 
                     WHERE p.id = player_id AND t.delegate_id = auth.uid()) OR 
             EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'ADMIN'));

-- Políticas para phases
CREATE POLICY "Cualquiera puede ver fases" 
  ON phases FOR SELECT 
  USING (true);

CREATE POLICY "Solo administradores pueden gestionar fases" 
  ON phases FOR ALL 
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'ADMIN'));

-- Políticas para matches
CREATE POLICY "Cualquiera puede ver partidos" 
  ON matches FOR SELECT 
  USING (true);

CREATE POLICY "Solo administradores pueden gestionar partidos" 
  ON matches FOR ALL 
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'ADMIN'));

-- =============================================
-- Auto-crear perfil al registrarse en auth.users
-- =============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NULL), 'PUBLICO')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ======================================================
-- Proteger cambios del campo role (solo desde service_role)
-- ======================================================
CREATE OR REPLACE FUNCTION public.enforce_role_update_by_service_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  jwt_role text := COALESCE((auth.jwt() ->> 'role')::text, '');
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF jwt_role <> 'service_role' THEN
      RAISE EXCEPTION 'Solo el servidor puede cambiar el campo role';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_role_protect ON public.profiles;
CREATE TRIGGER trg_profiles_role_protect
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_role_update_by_service_role();

-- =============================================
-- Políticas adicionales para profiles
-- =============================================
-- Reemplazar política UPDATE para añadir WITH CHECK simétrico
DROP POLICY IF EXISTS "Los usuarios pueden editar su propio perfil" ON profiles;
CREATE POLICY "Los usuarios pueden editar su propio perfil"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Permitir INSERT del propio perfil solo con role = 'PUBLICO'
DROP POLICY IF EXISTS "Cada usuario puede crear su propio perfil como PUBLICO" ON profiles;
CREATE POLICY "Cada usuario puede crear su propio perfil como PUBLICO"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role = 'PUBLICO');