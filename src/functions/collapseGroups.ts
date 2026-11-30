import { SimpleNode } from '../types.js'
import { Trace, TraceableEdge } from './traceFlow.js'

export function collapseNodes(
    nodes: SimpleNode[],
    collapsedGroups: string[]
): CollapsedNodes {
    const membersOf = new Map<string, SimpleNode[]>()

    for (const group of collapsedGroups) {
        const members = nodes.filter((node) => node.group === group)

        if (members.length > 1) {
            membersOf.set(group, members)
        }
    }

    const collapsed = nodes.flatMap((node) => {
        const members = membersOf.get(node.group ?? '')

        if (!members) {
            return [node]
        }

        return node === members[0]
            ? [collapsedNodeOf(node.group!, members)]
            : []
    })

    return {
        nodes: collapsed,
        memberIds: new Map(
            [...membersOf].flatMap(([group, members]) =>
                sides.map((side) => [
                    `${collapsedIdOf(group)}-${side}`,
                    members.map(({ id }) => `${id}-${side}`),
                ])
            )
        ),
    }
}

export function drawnIdsOf(memberIds: MemberIds): DrawnIds {
    return new Map(
        [...memberIds].flatMap(([collapsedId, ids]) =>
            ids.map((id): [string, string] => [id, collapsedId])
        )
    )
}

export function collapseEdges<Edge extends CollapsibleEdge>(
    edges: Edge[],
    drawnIds: DrawnIds
): Edge[] {
    const merged = new Map<string, Edge>()

    for (const edge of edges) {
        const source = drawnIds.get(edge.source) ?? edge.source
        const target = drawnIds.get(edge.target) ?? edge.target
        const isUnmerged = source === edge.source && target === edge.target

        if (isUnmerged) {
            merged.set(edge.id, edge)
        } else if (source !== target && edge.style.opacity !== 0) {
            const id = `merged-${source}>${target}`
            const { mergedEdgeIds = [] } = merged.get(id) ?? {}

            merged.set(id, {
                ...edge,
                id,
                source,
                target,
                mergedEdgeIds: [...mergedEdgeIds, edge.id],
            })
        }
    }

    return [...merged.values()]
}

export function collapseTrace(
    { nodeIds, edgeIds }: Trace,
    drawnEdges: CollapsibleEdge[],
    drawnIds: DrawnIds
): Trace {
    return {
        nodeIds: new Set([...nodeIds].map((id) => drawnIds.get(id) ?? id)),
        edgeIds: new Set(
            drawnEdges
                .filter(({ id, mergedEdgeIds = [id] }) =>
                    mergedEdgeIds.some((each) => edgeIds.has(each))
                )
                .map(({ id }) => id)
        ),
    }
}

export function linksToMembers(
    ids: string[],
    memberIds: MemberIds
): TraceableEdge[] {
    return ids.flatMap((id) =>
        (memberIds.get(id) ?? []).flatMap((memberId) => [
            linkBetween(id, memberId),
            linkBetween(memberId, id),
        ])
    )
}

function linkBetween(source: string, target: string): TraceableEdge {
    return { id: `link-${source}>${target}`, source, target, style: {} }
}

function collapsedNodeOf(group: string, members: SimpleNode[]): SimpleNode {
    const name = `${group} (${members.length})`
    const opacity = brightestOpacityOf(members)

    return {
        id: collapsedIdOf(group),
        label: name,
        abbreviation: name,
        group,
        ...(opacity === undefined ? {} : { opacity }),
    }
}

function brightestOpacityOf(members: SimpleNode[]) {
    if (members.every(({ opacity }) => opacity === undefined)) {
        return undefined
    }

    const [left, right] = sides.map((side) =>
        Math.max(
            ...members.map(({ opacity = 1 }) =>
                typeof opacity === 'object' ? opacity[side] : opacity
            )
        )
    )

    return { left, right }
}

function collapsedIdOf(group: string) {
    return `collapsed-${group}`
}

const sides = ['left', 'right'] as const

export interface CollapsedNodes {
    nodes: SimpleNode[]
    memberIds: MemberIds
}

export type MemberIds = Map<string, string[]>

export type DrawnIds = Map<string, string>

export interface CollapsibleEdge {
    id: string
    source: string
    target: string
    style: { opacity?: number }
    mergedEdgeIds?: string[]
}
