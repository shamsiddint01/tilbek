import { PopText } from '../motion/PopText'

interface PageHeadingProps {
  title: string
  description: string
}

export function PageHeading({ description, title }: PageHeadingProps) {
  return (
    <header className="page-heading">
      <h1 className="page-heading__title"><PopText by="word" text={title} /></h1>
      <p className="page-heading__description">{description}</p>
    </header>
  )
}
