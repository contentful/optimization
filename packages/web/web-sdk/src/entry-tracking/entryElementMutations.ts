import { ENTRY_ID_ATTRIBUTE } from '../constants'

const isNode = (value: unknown): value is Node =>
  typeof Node !== 'undefined' && value instanceof Node

const isElement = (node: Node): node is Element =>
  typeof Element !== 'undefined' && node instanceof Element

const isDocumentFragment = (node: Node): node is DocumentFragment =>
  typeof DocumentFragment !== 'undefined' && node instanceof DocumentFragment

export function collectElements(
  nodes: ReadonlySet<Node>,
  requireConnected: boolean,
  target: Set<Element>,
): void {
  nodes.forEach((node) => {
    if (isElement(node)) {
      if (!requireConnected || node.isConnected) target.add(node)
      node.querySelectorAll('*').forEach((element) => {
        if (!requireConnected || element.isConnected) target.add(element)
      })
      return
    }

    if (!isDocumentFragment(node)) return

    node.querySelectorAll('*').forEach((element) => {
      if (!requireConnected || element.isConnected) target.add(element)
    })
  })
}

export function collectEntryAttributeMutation(
  record: MutationRecord,
  addedNodes: Set<Node>,
  removedNodes: Set<Node>,
): boolean {
  if (record.type !== 'attributes' || record.attributeName !== ENTRY_ID_ATTRIBUTE) return false

  if (isNode(record.target)) {
    removedNodes.add(record.target)
    addedNodes.add(record.target)
  }

  return true
}

export function collectChildListMutation(
  record: MutationRecord,
  addedNodes: Set<Node>,
  removedNodes: Set<Node>,
): void {
  record.addedNodes.forEach((node) => {
    if (removedNodes.delete(node)) return
    addedNodes.add(node)
  })

  record.removedNodes.forEach((node) => {
    if (addedNodes.delete(node)) return
    removedNodes.add(node)
  })
}
