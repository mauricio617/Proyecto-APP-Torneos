import Link from 'next/link';
import Image from 'next/image';

export default function Home() {
  return (
    <div className="font-sans min-h-screen flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center p-8 sm:p-16">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-4">Torneo Recreativo de Microfútbol</h1>
          <h2 className="text-2xl text-gray-600 dark:text-gray-300">Urbanización Vallejo</h2>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl w-full">
          <Link
            href="/equipos"
            className="group rounded-lg border border-gray-200 dark:border-gray-800 p-6 transition-colors hover:border-green-500 hover:bg-green-50 dark:hover:bg-green-900/20"
          >
            <h2 className="mb-3 text-2xl font-semibold">
              Equipos{' '}
              <span className="inline-block transition-transform group-hover:translate-x-1 motion-reduce:transform-none">
                &rarr;
              </span>
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Explora los equipos participantes y sus jugadores.
            </p>
          </Link>

          <Link
            href="/calendario"
            className="group rounded-lg border border-gray-200 dark:border-gray-800 p-6 transition-colors hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20"
          >
            <h2 className="mb-3 text-2xl font-semibold">
              Calendario{' '}
              <span className="inline-block transition-transform group-hover:translate-x-1 motion-reduce:transform-none">
                &rarr;
              </span>
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Consulta los partidos programados por fase.
            </p>
          </Link>

          <Link
            href="/posiciones"
            className="group rounded-lg border border-gray-200 dark:border-gray-800 p-6 transition-colors hover:border-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/20"
          >
            <h2 className="mb-3 text-2xl font-semibold">
              Posiciones{' '}
              <span className="inline-block transition-transform group-hover:translate-x-1 motion-reduce:transform-none">
                &rarr;
              </span>
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Revisa las tablas de posiciones de las fases.
            </p>
          </Link>

          <Link
            href="/llaves"
            className="group rounded-lg border border-gray-200 dark:border-gray-800 p-6 transition-colors hover:border-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/20"
          >
            <h2 className="mb-3 text-2xl font-semibold">
              Llaves{' '}
              <span className="inline-block transition-transform group-hover:translate-x-1 motion-reduce:transform-none">
                &rarr;
              </span>
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Visualiza las llaves de eliminación directa.
            </p>
          </Link>
        </div>
      </main>
      
      <footer className="py-6 border-t border-gray-200 dark:border-gray-800 text-center text-sm text-gray-500 dark:text-gray-400">
        <p>© {new Date().getFullYear()} Torneo Recreativo de Microfútbol - Urbanización Vallejo</p>
      </footer>
    </div>
  );
}
