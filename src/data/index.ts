import { createLocalDataSource } from './repositories/local';
import type { DataSource } from './repositories/types';

// The single place that decides where data lives. FoundyFit 1.0 is local-only;
// the Firebase release will return a cloud DataSource here after sign-in.
export const data: DataSource = createLocalDataSource();
export const repos = data.repos;
export type { DataSource, Repositories } from './repositories/types';
