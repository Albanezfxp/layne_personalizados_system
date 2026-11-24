// Em dev, `/api` passa pelo proxy do Vite. Para falar direto com o backend
// (e exercitar o CORS), defina VITE_API_URL=http://localhost:3000/api.
const API_URL = import.meta.env.VITE_API_URL ?? '/api'

export async function api<T>(caminho: string, init?: RequestInit): Promise<T> {
  const resposta = await fetch(`${API_URL}${caminho}`, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!resposta.ok) throw new Error(`Erro ${resposta.status} em ${caminho}`)
  return resposta.json() as Promise<T>
}
