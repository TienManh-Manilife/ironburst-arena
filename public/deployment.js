// Deployment endpoint configuration.
// Keep empty for same-origin local/LAN hosting. Set the meta tag in index.html
// to the public Render service origin when deploying the frontend to GitHub Pages.
const configuredBase = document.querySelector('meta[name="ironburst-api-base"]')?.content?.trim() || '';
export const API_BASE_URL = configuredBase.replace(/\\/+$/, '');
export function apiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}
