#!/usr/bin/env node
import { main } from './cli'

// Piped into a reader that stops early (`| head`): drop the rest of the output quietly and
// finish, so the exit code is still the run's own.
for (const stream of [process.stdout, process.stderr]) {
  stream.on('error', error => {
    if ((error as NodeJS.ErrnoException).code !== 'EPIPE') throw error
  })
}

process.exitCode = await main(process.argv.slice(2))
