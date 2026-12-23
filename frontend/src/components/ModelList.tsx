/** Presentational only: renders the model catalog passed via props. */

import type { ImageModel } from '../types'

interface Props {
  models: ImageModel[]
}

export default function ModelList({ models }: Props) {
  if (models.length === 0) {
    return <p className="muted">No image models returned by the provider.</p>
  }
  return (
    <table className="model-table">
      <thead>
        <tr>
          <th>Model</th>
          <th>ID</th>
          <th>Seed</th>
          <th>Inputs</th>
        </tr>
      </thead>
      <tbody>
        {models.map((model) => (
          <tr key={model.id}>
            <td>{model.name}</td>
            <td className="mono">{model.id}</td>
            <td>{model.supports_seed ? 'yes' : '—'}</td>
            <td>{model.input_modalities.join(', ')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
