import type { ReactNode } from 'react'

interface PageHeadingProps {
  title: string
  /** Language of the title, when it is not the language of the page. */
  lang?: string
  children?: ReactNode
  actions?: ReactNode
}

/** The one large name of a page, what it is about, and what can be done here. */
export function PageHeading({ actions, children, lang, title }: PageHeadingProps) {
  return (
    <header className="page-head">
      <div className="page-head__text">
        <h1 className="page-heading__title" lang={lang}>{title}</h1>
        {children}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </header>
  )
}
