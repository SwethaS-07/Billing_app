import type { Model, ModelStatic, Transaction, WhereOptions } from "sequelize";

/**
 * Saves an ordered child list in one go: rows with an `id` are updated, new rows created,
 * rows missing from the payload deleted. Array order becomes `position`.
 * Keeping ids stable matters (e.g. products point at sub-category ids).
 */
export async function syncChildren<M extends Model>(
  model: ModelStatic<M>,
  where: WhereOptions,
  items: ({ id?: number | null } & Record<string, unknown>)[],
  fixed: Record<string, unknown>,
  transaction: Transaction,
) {
  const existing = (await model.findAll({ where, transaction })) as (M & { id: number })[];
  const keep = new Set(items.map((i) => i.id).filter((id): id is number => typeof id === "number"));
  const toRemove = existing.filter((r) => !keep.has(r.id)).map((r) => r.id);
  if (toRemove.length) await model.destroy({ where: { ...where, id: toRemove } as WhereOptions, transaction });

  for (const [position, { id, ...values }] of items.entries()) {
    const row = id ? existing.find((r) => r.id === id) : undefined;
    if (row) await row.update({ ...values, ...fixed, position } as never, { transaction });
    else await model.create({ ...values, ...fixed, position } as never, { transaction });
  }
}

/** Writes `position = index` for the given ids (drag-and-drop reorder). */
export async function reorder<M extends Model>(model: ModelStatic<M>, ids: number[], transaction?: Transaction) {
  await Promise.all(ids.map((id, position) => model.update({ position } as never, { where: { id } as WhereOptions, transaction })));
}
