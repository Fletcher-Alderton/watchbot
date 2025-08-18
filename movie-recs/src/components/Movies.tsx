'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Check } from 'lucide-react';

interface Movie {
  movie: {
    title: string;
    year: number;
    ids: {
      tmdb: number;
      imdb: string;
    };
    images: {
      poster: {
        full: string | null;
      };
    };
    genres?: string[];
  };
  last_watched_at: string;
}

export default function Movies() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const dragGhostRef = useRef<HTMLImageElement | null>(null);
  const [genreFilter, setGenreFilter] = useState<string>('All');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc' | 'random' | 'title'>('desc');
  const [selectedTmdbs, setSelectedTmdbs] = useState<Set<number>>(new Set());
  const [isDropOver, setIsDropOver] = useState(false);

  useEffect(() => {
    const fetchMovies = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/movies');
        
        if (!response.ok) {
          window.location.href = '/api/auth/login';
        }
        
        const data = await response.json();
        setMovies(data);
        setLoading(false);
      } catch {
        setError('Failed to fetch movies');
        setLoading(false);
      }
    };

    fetchMovies();
  }, []);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    movie: Movie
  ) => {
    try {
      const payload = {
        title: movie.movie.title,
        year: movie.movie.year,
        tmdb: movie.movie.ids.tmdb,
        imdb: movie.movie.ids.imdb,
        posterUrl: movie.movie.images.poster.full,
      };
      e.dataTransfer.setData('application/json+movie', JSON.stringify(payload));
      if (payload.posterUrl) {
        e.dataTransfer.setData('text/uri-list', payload.posterUrl);
      }
      e.dataTransfer.effectAllowed = 'copy';
      // Visual feedback while dragging
      const cardEl = e.currentTarget as HTMLElement;
      try {
        cardEl.classList.add('ring-2', 'ring-purple-500', 'scale-95', 'opacity-95', 'cursor-grabbing');
      } catch {}
      const imgEl = (e.currentTarget as HTMLElement).querySelector('img') as HTMLImageElement | null;
      if (imgEl) {
        const rect = imgEl.getBoundingClientRect();
        const ghost = imgEl.cloneNode(true) as HTMLImageElement;
        ghost.style.position = 'fixed';
        ghost.style.top = '-10000px';
        ghost.style.left = '-10000px';
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ghost.style.opacity = '1';
        ghost.style.pointerEvents = 'none';
        ghost.style.transform = 'none';
        document.body.appendChild(ghost);
        dragGhostRef.current = ghost;
        e.dataTransfer.setDragImage(ghost, 0, 0);
      }
    } catch {
      // no-op
    }
  };

  const handleTapSelect = (movie: Movie) => {
    try {
      const detail = {
        title: movie.movie.title,
        year: movie.movie.year,
        tmdb: movie.movie.ids.tmdb,
        imdb: movie.movie.ids.imdb,
        posterUrl: movie.movie.images.poster.full,
      };
      const event = new CustomEvent('movie-selected', { detail });
      window.dispatchEvent(event);
      setSelectedTmdbs((prev) => {
        const next = new Set(prev);
        const id = movie.movie.ids.tmdb;
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
    } catch {
      // no-op
    }
  };

  const handleDragEnd = (e?: React.DragEvent<HTMLDivElement>) => {
    if (dragGhostRef.current) {
      dragGhostRef.current.remove();
      dragGhostRef.current = null;
    }
    try {
      const cardEl = e?.currentTarget as HTMLElement | undefined;
      cardEl?.classList.remove('ring-2', 'ring-purple-500', 'scale-95', 'opacity-95', 'cursor-grabbing');
    } catch {}
  };

  const handleBarDragOver = (e: React.DragEvent) => {
    try {
      // Only indicate copy/move if payload is our movie JSON
      if (Array.from(e.dataTransfer.types || []).includes('application/json+movie')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setIsDropOver(true);
      }
    } catch {
      // no-op
    }
  };

  const handleBarDragLeave = () => {
    setIsDropOver(false);
  };

  const handleBarDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDropOver(false);
    try {
      const raw = e.dataTransfer.getData('application/json+movie');
      if (!raw) return;
      const data = JSON.parse(raw) as { tmdb?: number; imdb?: string };
      const event = new CustomEvent('movie-unselected', { detail: { tmdb: data.tmdb, imdb: data.imdb } });
      window.dispatchEvent(event);
      if (typeof data.tmdb === 'number') {
        setSelectedTmdbs((prev) => {
          const next = new Set(prev);
          next.delete(data.tmdb as number);
          return next;
        });
      }
    } catch {
      // no-op
    }
  };

  const allGenres = Array.from(new Set(movies.flatMap(m => m.movie.genres || []))).sort();
  const filtered = movies.filter(m => genreFilter === 'All' || (m.movie.genres || []).includes(genreFilter));
  const sorted = [...filtered].sort((a, b) => {
    const aTime = new Date(a.last_watched_at).getTime();
    const bTime = new Date(b.last_watched_at).getTime();
    if (sortOrder === 'desc') return bTime - aTime;
    if (sortOrder === 'asc') return aTime - bTime;
    if (sortOrder === 'random') return Math.random() - 0.5;
    if (sortOrder === 'title') return a.movie.title.localeCompare(b.movie.title);
    return 0;
  });

  return (
    <div
      className="lg:col-span-1 min-h-auto lg:max-h-screen lg:overflow-y-auto no-scrollbar"
      onDragOver={handleBarDragOver}
      onDragLeave={handleBarDragLeave}
      onDrop={handleBarDrop}
    >
      <div className={`px-4 py-5 ${isDropOver ? 'ring-2 ring-purple-500 rounded-2xl' : ''}`}>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-neutral-900 dark:text-neutral-100 text-lg font-semibold">Your watched movies</h1>
        </div>

        <div className="flex flex-col gap-3 mb-6">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-neutral-600 dark:text-neutral-300">Genre</span>
            <select
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
              className="input-pill bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 px-3 py-2 text-sm"
            >
              <option>All</option>
              {allGenres.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-neutral-600 dark:text-neutral-300">Order</span>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'desc' | 'asc' | 'random' | 'title')}
              className="input-pill bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 px-3 py-2 text-sm"
            >
              <option value="desc">Watched most recently</option>
              <option value="asc">Watched least recently</option>
              <option value="random">Random</option>
              <option value="title">Title</option>
            </select>
          </div>
        </div>

        {loading && (
          <div className="text-neutral-600 dark:text-neutral-300 text-sm">Loading your movies…</div>
        )}
        {error && (
          <div className="text-red-600 dark:text-red-400 mb-4 text-sm">{error}</div>
        )}

        <div className="flex flex-col gap-4">
          {sorted.map((movie, index) => (
            <div
              key={`${movie.movie.ids.tmdb}-${index}`}
              className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-900 bg-neutral-50 dark:bg-neutral-950 transition-transform duration-150 cursor-grab"
              draggable
              onDragStart={(e) => handleDragStart(e, movie)}
              onDragEnd={(e) => handleDragEnd(e)}
              onClick={() => handleTapSelect(movie)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleTapSelect(movie); } }}
            >
              {selectedTmdbs.has(movie.movie.ids.tmdb) && (
                <div className="absolute top-2 right-2 lg:hidden z-10">
                  <div className="h-6 w-6 rounded-full bg-green-500 text-white flex items-center justify-center text-xs shadow-md"><Check size={16} /></div>
                </div>
              )}
              <div className="flex gap-3 p-3">
                <div className="relative w-20 h-30 shrink-0 bg-neutral-200 dark:bg-neutral-800 rounded">
                  {movie.movie.images.poster.full ? (
                    <Image
                      src={movie.movie.images.poster.full}
                      alt={movie.movie.title}
                      fill
                      className="object-cover rounded"
                      sizes="80px"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-neutral-300 dark:bg-neutral-700 rounded">
                      <span className="text-neutral-600 dark:text-neutral-300 text-xs text-center px-2">
                        {movie.movie.title}
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-neutral-900 dark:text-neutral-100 text-sm font-medium truncate">{movie.movie.title}</h3>
                  <div className="text-neutral-500 dark:text-neutral-400 text-xs mb-1">{movie.movie.year}</div>
                  <div className="text-neutral-600 dark:text-neutral-300 text-xs">Watched {formatDate(movie.last_watched_at)}</div>
                  {movie.movie.genres && movie.movie.genres.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {movie.movie.genres.map((g) => (
                        <span key={g} className="text-[10px] px-2 py-0.5 rounded-full border border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 bg-white/70 dark:bg-neutral-900">{g}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {sorted.length === 0 && !loading && !error && (
          <div className="text-center py-12">
            <p className="text-neutral-600 dark:text-neutral-300 text-sm">
              No recently watched movies found.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}


