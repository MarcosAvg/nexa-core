import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import type { UseFormRegister, UseFormSetValue } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  PLACEHOLDER_LABELS,
  RESERVED_PLACEHOLDERS,
} from '../domain/placeholders'
import type { TemplateFormValues } from './template-form-model'

type Paragraph = TemplateFormValues['paragraphs'][number]

type ParagraphRowProps = {
  index: number
  total: number
  register: UseFormRegister<TemplateFormValues>
  onFocus: () => void
  onMove: (index: number, direction: -1 | 1) => void
  onRemove: (index: number) => void
}

function ParagraphRow({
  index,
  total,
  register,
  onFocus,
  onMove,
  onRemove,
}: ParagraphRowProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">
          Párrafo {index + 1}
        </span>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            aria-label={`Subir párrafo ${index + 1}`}
            disabled={index === 0}
            onClick={() => onMove(index, -1)}
          >
            <ArrowUp aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            aria-label={`Bajar párrafo ${index + 1}`}
            disabled={index === total - 1}
            onClick={() => onMove(index, 1)}
          >
            <ArrowDown aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            aria-label={`Eliminar párrafo ${index + 1}`}
            disabled={total === 1}
            onClick={() => onRemove(index)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>
      <Textarea
        rows={4}
        aria-label={`Contenido del párrafo ${index + 1}`}
        onFocus={onFocus}
        {...register(`paragraphs.${index}.text`)}
      />
    </div>
  )
}

function PlaceholderChips({ onInsert }: { onInsert: (token: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Marcadores autollenados</p>
      <div className="flex flex-wrap gap-2">
        {RESERVED_PLACEHOLDERS.map((key) => (
          <Button
            key={key}
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={() => onInsert(`{${key}}`)}
          >
            {`{${key}}`} · {PLACEHOLDER_LABELS[key] ?? key}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Se insertan en el párrafo activo. También puedes escribir otros
        marcadores como {'{campo}'}; se pedirán al generar la responsiva.
      </p>
    </div>
  )
}

function useParagraphActions({
  paragraphs,
  setValue,
  activeIndex,
  setActiveIndex,
}: {
  paragraphs: Paragraph[]
  setValue: UseFormSetValue<TemplateFormValues>
  activeIndex: number
  setActiveIndex: (index: number) => void
}) {
  const update = (next: Paragraph[]) =>
    setValue('paragraphs', next, { shouldDirty: true })
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction
    const current = paragraphs[index]
    const other = paragraphs[target]
    if (!current || !other) return
    const next = [...paragraphs]
    next[index] = other
    next[target] = current
    update(next)
    setActiveIndex(target)
  }
  const remove = (index: number) => {
    update(paragraphs.filter((_, itemIndex) => itemIndex !== index))
    setActiveIndex(Math.max(0, index - 1))
  }
  const insert = (token: string) => {
    const next = [...paragraphs]
    const current = next[activeIndex] ?? { text: '' }
    next[activeIndex] = {
      text: current.text ? `${current.text} ${token}` : token,
    }
    update(next)
  }
  const add = () => {
    update([...paragraphs, { text: '' }])
    setActiveIndex(paragraphs.length)
  }
  return { move, remove, insert, add }
}

export function TemplateParagraphEditor({
  paragraphs,
  setValue,
  activeIndex,
  setActiveIndex,
  register,
}: {
  paragraphs: Paragraph[]
  setValue: UseFormSetValue<TemplateFormValues>
  activeIndex: number
  setActiveIndex: (index: number) => void
  register: UseFormRegister<TemplateFormValues>
}) {
  const actions = useParagraphActions({
    paragraphs,
    setValue,
    activeIndex,
    setActiveIndex,
  })
  return (
    <div className="flex flex-col gap-4">
      <PlaceholderChips onInsert={actions.insert} />
      {paragraphs.map((_, index) => (
        <ParagraphRow
          key={index}
          index={index}
          total={paragraphs.length}
          register={register}
          onFocus={() => setActiveIndex(index)}
          onMove={actions.move}
          onRemove={actions.remove}
        />
      ))}
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={actions.add}
      >
        <Plus aria-hidden="true" />
        Agregar párrafo
      </Button>
    </div>
  )
}
