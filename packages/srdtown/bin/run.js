// Runs a block's command-line tool from srdtown, where its own bin is not linked.
// The tools read process.argv.slice(2), so the arguments pass through untouched.
export async function run(block) {
  const entry = import.meta.resolve(block)
  await import(new URL('./bin.js', entry).href)
}
