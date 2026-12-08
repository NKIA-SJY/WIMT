import { Hono } from 'hono'

const app = new Hono()
app.get('/', (c) => c.notFound())

export default app
