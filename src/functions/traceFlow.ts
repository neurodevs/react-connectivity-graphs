export function traceThrough(edges: TraceableEdge[], id: string): Trace {
    const edgeIds = unionOf(
        edgesByStream(edges).flatMap((carrying) => [
            edgesFollowedFrom(carrying, id, 'source', 'target'),
            edgesFollowedFrom(carrying, id, 'target', 'source'),
        ])
    )

    return { nodeIds: new Set([id, ...endsOf(edges, edgeIds)]), edgeIds }
}

export function traceBetween(
    edges: TraceableEdge[],
    first: string,
    second: string
): Trace {
    const edgeIds = unionOf(
        edgesByStream(edges).flatMap((carrying) => [
            edgesOnRoutes(carrying, first, second),
            edgesOnRoutes(carrying, second, first),
        ])
    )

    return { nodeIds: new Set(endsOf(edges, edgeIds)), edgeIds }
}

function endsOf(edges: TraceableEdge[], edgeIds: Set<string>) {
    return edges
        .filter(({ id }) => edgeIds.has(id))
        .flatMap(({ source, target }) => [source, target])
}

function edgesOnRoutes(edges: TraceableEdge[], from: string, to: string) {
    const onRoutes = new Set<string>()
    const visited = new Set([from])
    const route: string[] = []

    const followFrom = (id: string) => {
        if (id === to) {
            route.forEach((edgeId) => onRoutes.add(edgeId))
            return
        }

        const leadingOn = nodesThatReach(edges, to, visited)

        for (const edge of edges) {
            if (edge.source === id && leadingOn.has(edge.target)) {
                visited.add(edge.target)
                route.push(edge.id)
                followFrom(edge.target)
                route.pop()
                visited.delete(edge.target)
            }
        }
    }

    followFrom(from)

    return onRoutes
}

function nodesThatReach(
    edges: TraceableEdge[],
    to: string,
    avoided: Set<string>
) {
    const reaching = new Set([to])

    for (const id of reaching) {
        for (const { source, target } of edges) {
            if (target === id && !avoided.has(source)) {
                reaching.add(source)
            }
        }
    }

    return reaching
}

function edgesFollowedFrom(
    edges: TraceableEdge[],
    start: string,
    nearEnd: 'source' | 'target',
    farEnd: 'source' | 'target'
) {
    const reached = new Set([start])
    const followed = new Set<string>()

    for (const id of reached) {
        for (const edge of edges) {
            if (edge[nearEnd] === id) {
                followed.add(edge.id)
                reached.add(edge[farEnd])
            }
        }
    }

    return followed
}

function edgesByStream(edges: TraceableEdge[]) {
    const visible = edges.filter(({ style }) => style.opacity !== 0)
    const streams = new Set(visible.flatMap(({ stream }) => stream))

    return [...streams].map((stream) =>
        visible.filter(
            (edge) =>
                edge.stream === undefined ||
                [edge.stream].flat().some((carried) => carried === stream)
        )
    )
}

function unionOf(sets: Set<string>[]) {
    return new Set(sets.flatMap((set) => [...set]))
}

export interface Trace {
    nodeIds: Set<string>
    edgeIds: Set<string>
}

export interface TraceableEdge {
    id: string
    source: string
    target: string
    stream?: string | string[]
    style: { opacity?: number }
}
