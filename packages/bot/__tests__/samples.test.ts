import { expect, test } from 'bun:test'
import { ButtonStyle, ComponentType } from 'discord-api-types/v10'
import { type RollView, renderSampleRepliesModule, sampleReply } from '../src/index'

const view: RollView = [
  {
    type: ComponentType.Container,
    accent_color: 0x2f5d46,
    components: [
      { type: ComponentType.TextDisplay, content: '## 17' },
      {
        type: ComponentType.ActionRow,
        components: [
          {
            type: ComponentType.Button,
            style: ButtonStyle.Primary,
            label: 'Roll again',
            custom_id: 'gx:roll:core'
          },
          {
            type: ComponentType.Button,
            style: ButtonStyle.Link,
            label: 'Read the rule',
            url: 'https://example.test/rules/core'
          }
        ]
      },
      {
        type: ComponentType.ActionRow,
        components: [
          {
            type: ComponentType.StringSelect,
            custom_id: 'gx:open:core',
            placeholder: 'Linked entries',
            options: [{ label: 'Trap Table', value: 'tables::trap' }]
          }
        ]
      }
    ]
  }
]

test('a picture drops ids and a menu’s options, keeps what a control says', () => {
  const sample = sampleReply('/gx roll', view)
  expect(sample.command).toBe('/gx roll')
  expect(JSON.stringify(sample)).not.toContain('custom_id')
  expect(sample.components).toEqual([
    {
      type: 17,
      accent_color: 0x2f5d46,
      components: [
        { type: 10, content: '## 17' },
        {
          type: 1,
          components: [
            { type: 2, style: 1, label: 'Roll again' },
            { type: 2, style: 5, label: 'Read the rule', url: 'https://example.test/rules/core' }
          ]
        },
        { type: 1, components: [{ type: 3, placeholder: 'Linked entries' }] }
      ]
    }
  ])
})

test('renders the samples as a typed module', () => {
  const text = renderSampleRepliesModule({
    samples: { roll: sampleReply('/gx roll', view) },
    generator: 'src/gen-sample-replies.ts',
    regenerate: 'bun run gen:sample-replies'
  })
  expect(text).toContain('export type SampleReply = {')
  expect(text).toContain('export const DISCORD_SAMPLES: { readonly "roll": SampleReply } = {')
  expect(text).not.toContain('custom_id')
  const two = renderSampleRepliesModule({
    samples: { roll: sampleReply('/gx roll', view), lookup: sampleReply('/gx lookup', view) },
    generator: 'g',
    regenerate: 'r'
  })
  expect(two).toContain('{ readonly "roll": SampleReply; readonly "lookup": SampleReply }')
  expect(renderSampleRepliesModule({ samples: {}, generator: 'g', regenerate: 'r' })).toContain(
    'export const DISCORD_SAMPLES: {  } = {}'
  )
})
