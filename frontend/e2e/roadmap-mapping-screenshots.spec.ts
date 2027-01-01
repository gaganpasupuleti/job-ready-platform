/**
 * Mapping screenshots for official roadmap graphs. Edge counts must match the
 * served graph after hidden promo nodes and self-loops are removed.
 */
import { expect, test } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { apiBaseUrl, loadManifest, loginAccessToken, loginAs } from './helpers'
import { shouldHideOfficialNode } from '../src/features/roadmap-official/roadmapShLinks'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const shotDir = path.join(__dirname, 'artifacts', 'roadmap-mapping')

const SLUGS = ['ai-data-scientist', 'ai-engineer', 'javascript', 'api-design', 'git-github-beginner'] as const

const fixtures = loadManifest()

test.describe('Roadmap mapping screenshots', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, fixtures.users.student)
    await page.setViewportSize({ width: 1366, height: 900 })
  })

  for (const slug of SLUGS) {
    test(`${slug} draws graph connections`, async ({ page, request }) => {
      test.setTimeout(120_000)
      const token = await loginAccessToken(request, fixtures.users.student)
      const res = await request.get(`${apiBaseUrl()}/roadmap/official/${slug}/graph`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      expect(res.ok()).toBeTruthy()
      const graph = (await res.json()) as {
        nodes: Array<{ id: string; type?: string; data?: { label?: string; href?: string } }>
        edges: Array<{ id: string; source: string; target: string }>
      }
      const visibleIds = new Set(
        graph.nodes.filter((node) => !shouldHideOfficialNode(node)).map((node) => node.id),
      )
      const expectedEdges = graph.edges.filter(
        (edge) =>
          edge.source !== edge.target && visibleIds.has(edge.source) && visibleIds.has(edge.target),
      ).length
      const expectedLegends = graph.nodes.filter((node) => node.type === 'legend').length
      const expectedChecklists = graph.nodes.filter((node) => node.type === 'checklist').length

      await page.goto(`/roadmaps/${slug}`)
      await expect(page.locator('.ors-canvas .react-flow')).toBeVisible({ timeout: 60_000 })
      await expect(page.locator('.ors-toolbar .ors-controls')).toBeVisible()
      await expect(page.locator('.ors-canvas .ors-controls')).toHaveCount(0)
      await expect
        .poll(async () => page.locator('.ors-canvas .react-flow__node').count(), { timeout: 60_000 })
        .toBeGreaterThan(8)

      const readableTopic = page.locator('.ors-canvas .ors-node--topic').first()
      await expect(readableTopic).toBeVisible()
      await expect
        .poll(async () => (await readableTopic.boundingBox())?.height ?? 0, { timeout: 10_000 })
        .toBeGreaterThan(28)

      await expect
        .poll(async () => page.locator('.ors-canvas .react-flow__edge').count(), { timeout: 20_000 })
        .toBe(expectedEdges)

      if (slug === 'ai-data-scientist') {
        await expect(page.locator('.ors-canvas .ors-connector')).toHaveCount(34)
      }

      if (expectedLegends > 0) {
        await expect(page.locator('.ors-legend')).toHaveCount(expectedLegends)
      }
      if (expectedChecklists > 0) {
        await expect(page.locator('.ors-checklist')).toHaveCount(expectedChecklists)
      }

      if (slug === 'javascript') {
        const canvas = page.locator('.ors-canvas')
        const globalTopic = canvas.locator('.react-flow__node').filter({ hasText: /^Global$/ })
        await expect(globalTopic).toBeVisible()
        const canvasBox = await canvas.boundingBox()
        const globalBox = await globalTopic.boundingBox()
        expect(canvasBox).toBeTruthy()
        expect(globalBox).toBeTruthy()
        expect(globalBox!.x).toBeGreaterThanOrEqual(canvasBox!.x - 1)
        expect(globalBox!.x + globalBox!.width).toBeLessThanOrEqual(canvasBox!.x + canvasBox!.width + 1)
      }

      await page.getByRole('button', { name: 'Fit overview' }).click()
      await expect
        .poll(async () => (await readableTopic.boundingBox())?.height ?? 0, { timeout: 10_000 })
        .toBeGreaterThan(28)

      await page.screenshot({
        path: path.join(shotDir, `${slug}-1366.png`),
        fullPage: false,
      })
    })
  }
})
