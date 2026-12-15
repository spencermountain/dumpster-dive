import { setImmediate } from 'node:timers/promises'
import Queue from './Queue.js'

export class JobQueue {
  constructor(doWork, opts = {}) {
    this.doWork = doWork // function called for each job
    this.queue = new Queue() // jobs waiting to be handled
    this.active = 0 // jobs currently being handled
    // sums
    this.total = 0
    this.completed = 0
    this.errors = 0
    // settings
    this.maxActive = opts.maxActive ?? 1 // max jobs in progress at once
    this.warningSize = opts.warningSize // queue size threshold
    this.lowSize = opts.lowSize // queue has shrunk enough to take more
    // events
    this.onDrain = null // one-time callback for when everything finishes
    this.onWarning = null // sticky, called on each push past warningSize
    this.onLow = null // sticky, called after each job while the queue is at or below lowSize
  }
  // Adds one task and starts work if there's a free slot.
  push(task) {
    this.queue.add(task)
    this.total += 1
    // are we worried now about the queue getting too big?
    if (this.onWarning && this.warningSize && this.queue.length > this.warningSize) {
      this.onWarning(this.status)
    }
    this.next()
  }
  // is the queue idle?
  get isIdle() {
    return this.active <= 0 && this.queue.length === 0
  }
  get status() {
    return {
      idle: this.isIdle,
      queueLength: this.queue.length,
      total: this.total,
      completed: this.completed,
      errors: this.errors
    }
  }

  // Starts the next job if there's room, then keeps going until the queue is empty.
  async next() {
    // are we already running the max number of jobs?
    if (this.active >= this.maxActive || !this.queue.length) {
      return
    }
    this.active += 1
    try {
      const task = this.queue.get()
      await this.doWork(task)
      this.completed += 1
    } catch (e) {
      this.errors += 1
      console.error(e)
    }
    this.active -= 1
    // has the backlog eased enough to take more?
    if (this.onLow && this.lowSize !== undefined && this.queue.length <= this.lowSize) {
      this.onLow(this.status)
    }
    // is queue empty now?
    if (this.isIdle && this.onDrain) {
      const drainCb = this.onDrain
      this.onDrain = null
      drainCb(this.status)
    }
    // Let the event loop handle I/O and other events before the next job.
    await setImmediate()
    this.next()
  }
}

/*
const queue = new JobQueue(doTask, { maxActive: 2, warningSize: 3, lowSize: 1 })
// sticky callbacks
queue.onWarning = (status) => console.log('Queue warning',status)
queue.onLow = (status) => console.log('Queue has room again',status)
// fires only once when the queue is drained
queue.onDrain = (status) => console.log('Queue drained:', status)
*/
