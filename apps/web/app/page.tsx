import { ApiStatus } from './api-status';

// Placeholder until the UI design is approved.
export default function HomePage() {
  return (
    <main className="p-6">
      <h1 className="text-xl font-semibold">MarketLens</h1>
      <ApiStatus />
    </main>
  );
}
