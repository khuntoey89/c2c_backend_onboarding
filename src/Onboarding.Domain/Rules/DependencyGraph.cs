namespace Onboarding.Domain.Rules;

/// <summary>Validates "task waits for previous task" links so a template never contains a cycle.</summary>
public static class DependencyGraph
{
    /// <summary>Returns the ids that form a cycle, or an empty list when the graph is acyclic.</summary>
    public static IReadOnlyList<Guid> FindCycle(IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>> dependsOn)
    {
        var state = new Dictionary<Guid, int>(); // 0 = unvisited, 1 = visiting, 2 = done
        var stack = new List<Guid>();

        foreach (var node in dependsOn.Keys)
        {
            var cycle = Visit(node);
            if (cycle.Count > 0) return cycle;
        }
        return [];

        List<Guid> Visit(Guid node)
        {
            state.TryGetValue(node, out var s);
            if (s == 2) return [];
            if (s == 1)
            {
                var start = stack.IndexOf(node);
                return [.. stack[start..], node];
            }

            state[node] = 1;
            stack.Add(node);
            if (dependsOn.TryGetValue(node, out var next))
            {
                foreach (var dep in next)
                {
                    var cycle = Visit(dep);
                    if (cycle.Count > 0) return cycle;
                }
            }
            stack.RemoveAt(stack.Count - 1);
            state[node] = 2;
            return [];
        }
    }

    public static void EnsureAcyclic(IReadOnlyDictionary<Guid, IReadOnlyCollection<Guid>> dependsOn)
    {
        if (FindCycle(dependsOn).Count > 0)
            throw new DomainException("dependency_cycle", "งานในแม่แบบรอกันเองเป็นวง กรุณาแก้ลำดับงานที่ต้องรอ");
    }
}
