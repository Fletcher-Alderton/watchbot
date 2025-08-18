'use client';

import { useChat } from '@ai-sdk/react';
import { useState, useRef, useEffect } from 'react';
import { MessageCircle, Bot, User, Wrench, ArrowUp } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Image from 'next/image';

export default function Chat() {
  const [input, setInput] = useState('');
  const chatApi = useChat() as any;
  const { messages, sendMessage } = chatApi as { messages: any[]; sendMessage: (args: any) => void };
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [draftPosters, setDraftPosters] = useState<Array<{ url: string; title?: string; tmdb?: number; imdb?: string }>>([]);
  const draftDragGhostRef = useRef<HTMLImageElement | null>(null);
  const [hiddenPrefill, setHiddenPrefill] = useState<string[]>([]);
  const canSend = Boolean(input.trim() || hiddenPrefill.length > 0);
  const hasDraft = canSend || draftPosters.length > 0;

  const handleNewChat = () => {
    try {
      if (typeof chatApi?.setMessages === 'function') {
        chatApi.setMessages([]);
      } else if (typeof (chatApi?.clear ?? undefined) === 'function') {
        chatApi.clear();
      } else {
        // Fallback if the hook doesn't expose a clear API
        // Soft reset by reloading the page
        window.location.reload();
        return;
      }
    } catch {}
    setInput('');
    setDraftPosters([]);
    setHiddenPrefill([]);
    inputRef.current?.focus();
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    const hidden = hiddenPrefill.filter(Boolean).join('\n\n');
    const payload = trimmed && hidden ? `${trimmed}\n\n${hidden}` : (trimmed || hidden);
    if (!payload) return;
    sendMessage({ text: payload });
    setInput('');
    setDraftPosters([]);
    setHiddenPrefill([]);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() || hiddenPrefill.length > 0) {
        handleSubmit(e);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const applyMovieSelection = (data: {
    title?: string;
    year?: number;
    tmdb?: number;
    imdb?: string;
    posterUrl?: string;
  }) => {
    const title = data.title || 'Unknown Title';
    const year = data.year ? ` (${data.year})` : '';
    const idLine = data.tmdb ? `TMDB: ${data.tmdb}` : data.imdb ? `IMDB: ${data.imdb}` : '';
    const posterLine = data.posterUrl ? `\n\n![${title} poster](${data.posterUrl})` : '';
    const prefill = `Let's talk about ${title}${year}.${idLine}${posterLine}`.trim();
    setHiddenPrefill(prev => [...prev, prefill]);
    if (data.posterUrl) {
      setDraftPosters((prev) => [...prev, { url: data.posterUrl!, title, tmdb: data.tmdb, imdb: data.imdb }]);
    }
    inputRef.current?.focus();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    try {
      const raw = e.dataTransfer.getData('application/json+movie');
      if (!raw) return;
      const data = JSON.parse(raw) as {
        title?: string;
        year?: number;
        tmdb?: number;
        imdb?: string;
        posterUrl?: string;
      };
      applyMovieSelection(data);
    } catch {
      // no-op
    }
  };

  useEffect(() => {
    const onMovieSelected = (e: Event) => {
      try {
        const custom = e as CustomEvent;
        const detail = (custom?.detail || {}) as {
          title?: string;
          year?: number;
          tmdb?: number;
          imdb?: string;
          posterUrl?: string;
        };
        applyMovieSelection(detail);
      } catch {}
    };
    const onMovieUnselected = (e: Event) => {
      try {
        const custom = e as CustomEvent;
        const detail = (custom?.detail || {}) as { tmdb?: number; imdb?: string };
        removeMovieSelection(detail);
      } catch {}
    };
    window.addEventListener('movie-selected', onMovieSelected as EventListener);
    window.addEventListener('movie-unselected', onMovieUnselected as EventListener);
    return () => {
      window.removeEventListener('movie-selected', onMovieSelected as EventListener);
      window.removeEventListener('movie-unselected', onMovieUnselected as EventListener);
    };
  }, []);

  function isToolPart(part: any): boolean {
    return Boolean(part && typeof part.type === 'string' && part.type.startsWith('tool-'));
  }

  function ToolPart({ part }: { part: any }) {
    const toolType: string = part?.type || '';
    const toolName = toolType.replace(/^tool-/, '') || 'tool';
    // Try to surface an image if the tool returned one
    const posterUrl: string | undefined =
      part?.posterUrl || part?.result?.posterUrl || part?.data?.posterUrl;
    return (
      <div className="mt-2 text-xs">
        <div className="inline-flex items-center space-x-2 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-300/10 dark:text-amber-200 px-2 py-0.5">
          <Wrench size={12} />
          <span className="font-medium">Tool • {toolName}</span>
        </div>
        {isTMDBImageUrl(posterUrl) && (
          <span className="inline-block mt-2">
            <Image
              src={posterUrl!}
              alt="Movie poster"
              width={160}
              height={240}
              className="rounded-md shadow-sm"
            />
          </span>
        )}
        <details className="mt-2 group">
          <summary className="cursor-pointer text-amber-700 dark:text-amber-300/90 hover:underline select-none">
            View tool input/output
          </summary>
          <pre className="mt-2 bg-gray-200 dark:bg-gray-600/60 rounded p-2 overflow-x-auto">
            {JSON.stringify(part, null, 2)}
          </pre>
        </details>
      </div>
    );
  }

  function isTMDBImageUrl(url?: string): boolean {
    if (!url) return false;
    try {
      const u = new URL(url);
      return (
        u.protocol === 'https:' &&
        u.hostname === 'image.tmdb.org' &&
        /^\/t\/p\//.test(u.pathname)
      );
    } catch {
      return false;
    }
  }

  function isImageLikePart(part: any): boolean {
    if (!part) return false;
    const hasImageField = typeof part.image === 'string' || typeof part.image?.url === 'string';
    const isFileImage = part.type === 'file' && (part.mimeType?.startsWith?.('image/') || part.contentType?.startsWith?.('image/'));
    return Boolean(hasImageField || isFileImage);
  }

  function removeMovieSelection(ids: { tmdb?: number; imdb?: string }) {
    const tmdbToken = typeof ids.tmdb === 'number' ? `TMDB: ${ids.tmdb}` : undefined;
    const imdbToken = ids.imdb ? `IMDB: ${ids.imdb}` : undefined;

    setDraftPosters((prev) => {
      const next = [...prev];
      const idx = next.findIndex((p) => (
        (typeof ids.tmdb === 'number' && p.tmdb === ids.tmdb) ||
        (ids.imdb && p.imdb === ids.imdb)
      ));
      if (idx !== -1) next.splice(idx, 1);
      return next;
    });

    setHiddenPrefill((prev) => {
      const next = [...prev];
      const index = next.findIndex((s) => (
        (tmdbToken && s.includes(tmdbToken)) || (imdbToken && s.includes(imdbToken!))
      ));
      if (index !== -1) next.splice(index, 1);
      return next;
    });
  }

  function sanitizeUserTextForDisplay(text: string): string {
    if (!text) return text;
    let cleaned = text;
    // Remove prefill phrase "Let's talk about ... ."
    cleaned = cleaned.replace(/\bLet's talk about[^.]*\./gi, '');
    // Remove TMDB and IMDB id lines
    cleaned = cleaned.replace(/\bTMDB:\s*\d+\b/gi, '');
    cleaned = cleaned.replace(/\bIMDB:\s*tt\d+\b/gi, '');
    // Collapse extra spaces/newlines
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
    cleaned = cleaned.replace(/[ \t]{2,}/g, ' ');
    return cleaned.trim();
  }

  function PromptCard({ title, subtitle, onClick, cardClass = '' }: { title: string; subtitle?: string; onClick: () => void; cardClass?: string }) {
    return (
      <button onClick={onClick} className={`text-left rounded-2xl border shadow-elevated hover:shadow-md transition-shadow p-3 w-full ${cardClass} hover:cursor-pointer`}>
        <div className="flex items-start gap-2.5">
          <div className="min-w-0">
            <div className="text-neutral-900 dark:text-neutral-100 text-sm font-medium leading-snug">{title}</div>
            {subtitle && <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{subtitle}</div>}
          </div>
        </div>
      </button>
    );
  }

  function PromptCardsSection({ onUsePrompt }: { onUsePrompt: (p: string) => void }) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 hover:cursor-pointer">
        <PromptCard
          title="Create a cozy weekend marathon of feel‑good films"
          onClick={() => onUsePrompt('Create a cozy weekend marathon of feel‑good films')}
          cardClass="border-rose-100 dark:border-rose-400/20 bg-rose-50/70 dark:bg-rose-400/10 hover:bg-rose-50"
        />
        <PromptCard
          title="What should I watch if I loved Dune and Arrival?"
          onClick={() => onUsePrompt('What should I watch if I loved Dune and Arrival?')}
          cardClass="border-indigo-100 dark:border-indigo-400/20 bg-indigo-50/70 dark:bg-indigo-400/10 hover:bg-indigo-50"
        />
        <PromptCard
          title="Recommend 5 underrated sci‑fi movies from the 2000s and why"
          onClick={() => onUsePrompt('Recommend 5 underrated sci‑fi movies from the 2000s and why')}
          cardClass="border-amber-100 dark:border-amber-400/20 bg-amber-50/70 dark:bg-amber-400/10 hover:bg-amber-50"
        />
      </div>
    );
  }

  return (
    <>
      {/* Chat Window */}
      <div
        className='h-full w-full bg-transparent flex flex-col'
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-neutral-800 bg-transparent">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs shadow-elevated">
              <MessageCircle size={12} />
              <span className="font-medium">MovieBot 1.0</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleNewChat} className="chip hidden sm:inline-flex">New chat</button>
          </div>
        </div>

        {/* Messages Container */}
        <div className={`flex-1 overflow-y-auto no-scrollbar px-3 py-4`}>
          {messages.length === 0 && !hasDraft ? (
            <div className="mx-auto w-full max-w-3xl h-full flex flex-col">
              <div className="text-xl font-semibold text-neutral-900 dark:text-neutral-100 text-center px-2 mt-[10vh] sm:mt-[12vh] md:mt-[16vh]">
                Drag a movie from the list or try a prompt to get started
              </div>
              <div className="mt-auto mb-2">
                <PromptCardsSection
                  onUsePrompt={(p) => {
                    setInput('');
                    setDraftPosters([]);
                    setHiddenPrefill([]);
                    sendMessage({ text: p });
                    inputRef.current?.focus();
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-3xl space-y-4">
              {messages.map((message) => (
                <div key={message.id} className="flex items-start gap-3">
                  <div className={`shrink-0 mt-0.5 flex h-6 w-6 items-center justify-center rounded-full ${message.role === 'user' ? 'bg-neutral-900 text-white' : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100'}`}>
                    {message.role === 'user' ? <User size={14} /> : <Bot size={14} />}
                  </div>
                  <div className={`flex-1 rounded-2xl px-4 py-3 border ${
                    message.role === 'user'
                      ? 'bg-neutral-900 text-white border-neutral-800'
                      : 'bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border-neutral-200 dark:border-neutral-800'
                  }`}>
                  {message.parts.map((part: any, i: number) => {
                      if (isImageLikePart(part)) {
                        const src = typeof (part as any).image === 'string'
                          ? (part as any).image
                          : (part as any).image?.url || (part as any).url || '';
                        const alt = (part as any).alt || 'Image';
                        if (!src) return null;
                        if (isTMDBImageUrl(src)) {
                          return (
                            <div key={`${message.id}-${i}`} className="my-2">
                              <Image
                                src={src}
                                alt={alt}
                                width={160}
                                height={240}
                                className="rounded-md shadow-sm"
                              />
                            </div>
                          );
                        }
                        // eslint-disable-next-line @next/next/no-img-element
                        return <img key={`${message.id}-${i}`} src={src} alt={alt} className="max-w-full rounded my-2" />;
                      }
                      if (part.type === 'text') {
                        const originalText = (part as any).text as string;
                        const text = message.role === 'user' ? sanitizeUserTextForDisplay(originalText) : originalText;
                        return (
                          <div key={`${message.id}-${i}`} className="text-sm leading-relaxed">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                a: ({ node, href, children, ...props }: any) => {
                                  const url = typeof href === 'string' ? href : undefined;
                                  if (isTMDBImageUrl(url)) {
                                    return (
                                      <a
                                        href={url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-block my-2"
                                      >
                                        <Image
                                          src={url!}
                                          alt={String(children) || 'Movie poster'}
                                          width={160}
                                          height={240}
                                          className="rounded border border-neutral-200 dark:border-neutral-800"
                                        />
                                      </a>
                                    );
                                  }
                                  return (
                                    <a
                                      className="underline text-neutral-800 dark:text-neutral-200 hover:opacity-80"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      href={url}
                                      {...props}
                                    >
                                      {children}
                                    </a>
                                  );
                                },
                                p: ({ node, ...props }: any) => (
                                  <p className="mb-2 last:mb-0" {...props} />
                                ),
                                img: ({ src, alt }: any) => {
                                  const url = typeof src === 'string' ? src : '';
                                  if (isTMDBImageUrl(url)) {
                                    return (
                                      <span className="inline-block my-2">
                                        <Image
                                          src={url}
                                          alt={alt || 'Movie poster'}
                                          width={160}
                                          height={240}
                                          className="rounded border border-neutral-200 dark:border-neutral-800"
                                        />
                                      </span>
                                    );
                                  }
                                  // Fallback to regular img for non-whitelisted domains
                                  // eslint-disable-next-line @next/next/no-img-element
                                  return <img src={url} alt={alt || ''} className="max-w-full rounded border border-neutral-200 dark:border-neutral-800" />;
                                },
                                ul: ({ node, ...props }: any) => (
                                  <ul className="list-disc pl-5 my-2 space-y-1" {...props} />
                                ),
                                ol: ({ node, ...props }: any) => (
                                  <ol className="list-decimal pl-5 my-2 space-y-1" {...props} />
                                ),
                                li: ({ node, ...props }: any) => (
                                  <li className="leading-relaxed" {...props} />
                                ),
                                h1: ({ node, ...props }: any) => (
                                  <h1 className="text-base font-medium mt-2 mb-1" {...props} />
                                ),
                                h2: ({ node, ...props }: any) => (
                                  <h2 className="text-sm font-medium mt-2 mb-1" {...props} />
                                ),
                                h3: ({ node, ...props }: any) => (
                                  <h3 className="text-sm font-medium mt-2 mb-1" {...props} />
                                ),
                                blockquote: ({ node, ...props }: any) => (
                                  <blockquote
                                    className="border-l-4 border-neutral-200 dark:border-neutral-800 pl-3 my-2 italic"
                                    {...props}
                                  />
                                ),
                                code: ({ inline, className, children, ...props }: any) => {
                                  if (inline) {
                                    return (
                                      <code
                                        className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[0.85em]"
                                        {...props}
                                      >
                                        {children}
                                      </code>
                                    );
                                  }
                                  return (
                                    <pre className="text-xs bg-neutral-100 dark:bg-neutral-900 p-2 rounded mt-2 overflow-x-auto border border-neutral-200 dark:border-neutral-800">
                                      <code {...props}>{children}</code>
                                    </pre>
                                  );
                                },
                              }}
                            >
                              {text}
                            </ReactMarkdown>
                          </div>
                        );
                      }
                      if (isToolPart(part)) {
                        return <ToolPart key={`${message.id}-${i}`} part={part} />;
                      }
                      return null;
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {draftPosters.length > 0 && (
            <div className="mx-auto w-full max-w-3xl space-y-4 mt-4">
              <div className="flex items-start gap-3">
                <div className={`shrink-0 mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-neutral-900 text-white`}>
                  <User size={14} />
                </div>
                <div className={`flex-1 rounded-2xl px-4 py-3 bg-neutral-900 text-white border border-neutral-800`}>
                  <div className="text-xs opacity-80 mb-2">Selected movies</div>
                  <div className="flex flex-wrap gap-3">
                    {draftPosters.map((p, idx) => (
                      <div
                        key={`draft-${idx}`}
                        className="relative group transition-transform duration-150 cursor-grab"
                        draggable
                        onDragStart={(e) => {
                          try {
                            const payload = {
                              title: p.title,
                              tmdb: p.tmdb,
                              imdb: p.imdb,
                              posterUrl: p.url,
                            };
                            e.dataTransfer.setData('application/json+movie', JSON.stringify(payload));
                            if (p.url) e.dataTransfer.setData('text/uri-list', p.url);
                            e.dataTransfer.effectAllowed = 'move';
                            const cardEl = e.currentTarget as HTMLElement;
                            try {
                              cardEl.classList.add('scale-95', 'opacity-95', 'cursor-grabbing');
                            } catch {}
                            const imgEl = cardEl.querySelector('img') as HTMLImageElement | null;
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
                              draftDragGhostRef.current = ghost;
                              // Align the drag image with the cursor
                              e.dataTransfer.setDragImage(ghost, 0, 0);
                            }
                          } catch {}
                        }}
                        onDragEnd={(e) => {
                          const cardEl = e.currentTarget as HTMLElement;
                          try {
                            cardEl.classList.remove('scale-95', 'opacity-95', 'cursor-grabbing');
                          } catch {}
                          if (draftDragGhostRef.current) {
                            draftDragGhostRef.current.remove();
                            draftDragGhostRef.current = null;
                          }
                        }}
                      >
                        <button
                          type="button"
                          aria-label="Remove from draft"
                          onClick={() => removeMovieSelection({ tmdb: p.tmdb, imdb: p.imdb })}
                          className="absolute -top-1 -right-1 z-10 h-6 w-6 rounded-full bg-neutral-800/80 text-white/90 hover:text-red-500 hover:bg-neutral-800 transition-colors flex items-center justify-center shadow"
                        >
                          ×
                        </button>
                        <Image
                          src={p.url}
                          alt={p.title || 'Poster'}
                          width={96}
                          height={144}
                          className="rounded border border-neutral-700"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {messages.length > 0 && messages[messages.length - 1]?.role === 'assistant' && messages[messages.length - 1]?.parts.length === 0 && (
            <div className="flex justify-start">
              <div className="bg-neutral-100 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 rounded-md px-3 py-2 border border-neutral-200 dark:border-neutral-800">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <div className="px-3 pb-4">
          <div className="mx-auto w-full max-w-3xl">
            <div className={`input-pill bg-white dark:bg-neutral-900/90 text-neutral-900 dark:text-neutral-100 placeholder-neutral-500 dark:placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-400 dark:focus:ring-neutral-700 ${
              isDragOver ? 'ring-2 ring-purple-500 ring-offset-2 ring-offset-transparent' : ''
            } px-3 py-2`}>
              <form onSubmit={handleSubmit} className="flex items-center gap-2 w-full">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask anything about movies"
                  className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none border-0"
                />
                <button
                  type="submit"
                  disabled={!canSend}
                  className={`h-9 w-9 inline-flex items-center justify-center rounded-full transition-colors ${
                    canSend
                      ? 'bg-neutral-900 text-white hover:bg-neutral-800'
                      : 'bg-neutral-200 text-neutral-400 cursor-not-allowed'
                  }`}
                >
                  <ArrowUp size={18} />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}