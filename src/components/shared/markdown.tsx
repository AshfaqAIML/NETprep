'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import { cn } from '@/lib/utils'

interface MarkdownProps {
  content: string
  className?: string
}

export function Markdown({ content, className }: MarkdownProps) {
  return (
    <div className={cn('prose-netprep', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          // 'htmlAndMathml' is KaTeX's default, pinned explicitly (Prompt 22):
          // alongside the visual layout every formula ships a visually-hidden
          // MathML copy that assistive technology reads aloud, so mathematical
          // content is never an image-of-text for screen-reader users.
          // throwOnError: false keeps a malformed formula from breaking a
          // live examination — it renders the raw TeX instead.
          [rehypeKatex, { strict: false, throwOnError: false, output: 'htmlAndMathml' }],
        ]}
        components={{
          a: ({ node, ...props }) => <a target="_blank" rel="noopener noreferrer" {...props} />,
          code: ({ inline, className: cls, children, ...props }: any) => {
            if (inline) {
              return <code className={cls} {...props}>{children}</code>
            }
            return (
              <code className={cls} {...props}>
                {children}
              </code>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
