const WORD_MAP: Record<string, string> = {
  ai: 'AI',
  and: 'and',
  api: 'API',
  aspnet: 'ASP.NET',
  aws: 'AWS',
  bi: 'BI',
  cpp: 'C++',
  css: 'CSS',
  dba: 'DBA',
  devops: 'DevOps',
  devrel: 'DevRel',
  devsecops: 'DevSecOps',
  git: 'Git',
  github: 'GitHub',
  graphql: 'GraphQL',
  html: 'HTML',
  ios: 'iOS',
  javascript: 'JavaScript',
  leetcode: 'LeetCode',
  mlops: 'MLOps',
  mongodb: 'MongoDB',
  nextjs: 'Next.js',
  nodejs: 'Node.js',
  of: 'of',
  on: 'on',
  php: 'PHP',
  postgresql: 'PostgreSQL',
  qa: 'QA',
  sql: 'SQL',
  typescript: 'TypeScript',
  ui: 'UI',
  ux: 'UX',
  wordpress: 'WordPress',
}

const TITLE_OVERRIDES: Record<string, string> = {
  'Datastructures And Algorithms': 'Data Structures and Algorithms',
  'Git Github': 'Git and GitHub',
  'Git Github Beginner': 'Git and GitHub Beginner',
  'Shell Bash': 'Shell / Bash',
}

export function displayRoadmapTitle(title: string): string {
  const trimmed = title.trim()
  if (!trimmed) return title
  if (TITLE_OVERRIDES[trimmed]) return TITLE_OVERRIDES[trimmed]
  return trimmed
    .split(/\s+/)
    .map((word, index) => {
      const mapped = WORD_MAP[word.toLowerCase()]
      if (!mapped) return word
      if (index === 0 && (mapped === 'and' || mapped === 'on' || mapped === 'of')) {
        return word
      }
      return mapped
    })
    .join(' ')
}

export function displayRoadmapDescription(title: string, description: string): string {
  if (!description.trim() || /^Career path:\s*[\w-]+\.?$/i.test(description.trim())) {
    return `Follow the ${displayRoadmapTitle(title)} map, open each topic, and read notes when they are available.`
  }
  return description
}
