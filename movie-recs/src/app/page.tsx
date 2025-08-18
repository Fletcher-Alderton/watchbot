import Chat from '../components/Chat';
import Movies from '../components/Movies';

export default function Home() {
  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden">
      <div className="mx-auto max-w-7xl px-3 lg:px-6 py-4 lg:py-6 lg:h-full">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:h-full">
          <div className="lg:col-span-2 card shadow-elevated overflow-hidden lg:h-full flex flex-col">
            <Chat/>
          </div>
          <div className="card shadow-elevated overflow-hidden lg:h-full flex flex-col">
            <Movies />
          </div>
        </div>
      </div>
    </div>
  );
}
