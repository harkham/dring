import type { MetadataRoute } from 'next';

/** What a phone needs to install the app on its home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Dring',
    short_name: 'Dring',
    description: 'Call someone, speak English, get better.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ff8b79',
    theme_color: '#ff8b79',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
