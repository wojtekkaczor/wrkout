import { CATALOG_EXERCISES } from '@/catalog'
import { repos } from './repos'

/**
 * Catalogue exercises become ordinary exercise documents the first time they
 * are needed, so they can be renamed or adjusted like any other.
 */
export async function ensureCatalogExercises(ids: Iterable<string>): Promise<void> {
  const needed = new Set(ids)
  for (const { id, role: _role, needs: _needs, ...exercise } of CATALOG_EXERCISES) {
    if (needed.has(id) && !(await repos.exercises.get(id))) {
      await repos.exercises.put(id, exercise)
    }
  }
}
