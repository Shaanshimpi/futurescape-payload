import { seedFuturescapeFoundation } from './seed-futurescape'

async function run() {
  try {
    await seedFuturescapeFoundation()
    // eslint-disable-next-line no-console
    console.log('Seed complete')
    process.exit(0)
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e)
    process.exit(1)
  }
}

void run()

