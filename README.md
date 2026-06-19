# Ruleta PUBG — Rotación de Squad

Ruleta web para decidir quién rota en el team de PUBG cuando son más de 4 jugadores.

## Jugadores por defecto

mati, eze, naza, kalel, lauti

## Cómo funciona

- El squad es de **4 jugadores**.
- Si hay 5 o más, la ruleta elige quién queda afuera.
- **Modo justo**: prioriza a quien menos veces se sentó en el banco.
- Podés agregar o quitar jugadores.
- El historial se guarda en el navegador (localStorage).

## Desarrollo local

```bash
npm install
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).

## Deploy en Vercel

1. Subí el repo a GitHub.
2. Entrá a [vercel.com](https://vercel.com) → **Add New Project**.
3. Importá el repositorio.
4. Vercel detecta Next.js automáticamente → **Deploy**.

O con la CLI:

```bash
npm i -g vercel
vercel
```

## Stack

- Next.js 15
- React 19
- TypeScript
