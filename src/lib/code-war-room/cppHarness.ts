// The problem bank stores function arguments as literals. Build C++17 values
// from the parsed data, never interpolate raw problem text into executable code.
type Shape =
  | { kind: 'int' | 'long' | 'double' | 'bool' | 'string' }
  | { kind: 'vector' | 'map' | 'optional'; child: Shape }
  | { kind: 'unknown' };

const UNKNOWN: Shape = { kind: 'unknown' };
const has = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

function infer(values: unknown[]): Shape {
  const present = values.filter(value => value !== null && value !== undefined);
  if (!present.length) return values.length ? { kind: 'optional', child: UNKNOWN } : UNKNOWN;
  let shape: Shape;
  if (present.every(Array.isArray)) shape = { kind: 'vector', child: infer(present.flat()) };
  else if (present.every(value => typeof value === 'number')) {
    const numbers = present as number[];
    shape = { kind: numbers.some(value => !Number.isInteger(value)) ? 'double' : numbers.some(value => value < -2147483648 || value > 2147483647) ? 'long' : 'int' };
  } else if (present.every(value => typeof value === 'boolean')) shape = { kind: 'bool' };
  else if (present.every(value => typeof value === 'string')) shape = { kind: 'string' };
  else if (present.every(value => has(value) && Object.keys(value).every(key => /^-?\d+$/.test(key)))) {
    shape = { kind: 'map', child: infer(present.flatMap(value => Object.values(value as Record<string, unknown>))) };
  } else throw new Error('The test data uses mixed types that need a custom C++ adapter.');
  return present.length === values.length ? shape : { kind: 'optional', child: shape };
}

function cppType(shape: Shape): string {
  switch (shape.kind) {
    case 'vector': return `vector<${cppType(shape.child)}>`;
    case 'map': return `map<int, ${cppType(shape.child)}>`;
    case 'optional': return `optional<${cppType(shape.child)}>`;
    case 'string': return 'string';
    case 'long': return 'long long';
    case 'unknown': return 'int';
    default: return shape.kind;
  }
}

function literal(value: unknown, shape: Shape): string {
  if (shape.kind === 'optional') return value === null ? 'nullopt' : `${cppType(shape)}{${literal(value, shape.child)}}`;
  if (shape.kind === 'vector') return `${cppType(shape)}{${(value as unknown[]).map(item => literal(item, shape.child)).join(', ')}}`;
  if (shape.kind === 'map') return `${cppType(shape)}{${Object.entries(value as Record<string, unknown>).map(([key, item]) => `{${Number(key)}, ${literal(item, shape.child)}}`).join(', ')}}`;
  if (shape.kind === 'string') return `string(${JSON.stringify(value)})`;
  if (shape.kind === 'bool') return value ? 'true' : 'false';
  if (value === Infinity) return 'numeric_limits<double>::infinity()';
  if (value === -Infinity) return '-numeric_limits<double>::infinity()';
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Unsupported C++ input literal.');
  if (shape.kind === 'double') return `static_cast<double>(${value})`;
  return `${value}${shape.kind === 'long' ? 'LL' : ''}`;
}

export interface CppPlan {
  functionName: string;
  parameterNames: string[];
  parameterTypes: string[];
  declarations: string[][];
}
export function makeCppPlan(functionName: string, names: string[], args: unknown[][]): CppPlan {
  if (!/^[a-zA-Z_]\w*$/.test(functionName) || !names.every(name => /^[a-zA-Z_]\w*$/.test(name))) throw new Error('Invalid C++ function signature.');
  if (!args.length || args.some(values => values.length !== names.length)) throw new Error('Test cases have different argument counts; a custom adapter is needed.');
  const shapes = names.map((_, index) => infer(args.map(values => values[index])));
  return {
    functionName,
    parameterNames: names,
    parameterTypes: shapes.map(cppType),
    declarations: args.map(values => shapes.map((shape, index) => literal(values[index], shape))),
  };
}

const headers = [
  'algorithm','array','bitset','cassert','cmath','cstdint','climits','deque','functional','iomanip','iostream','limits','list','map','numeric','optional','queue','set','sstream','stack','string','tuple','type_traits','unordered_map','unordered_set','utility','vector',
].map(header => `#include <${header}>`).join('\n');

export function cppStarter(plan: CppPlan, expectedValues: unknown[]): string {
  let result = 'auto';
  let initial = 'nullptr';
  try {
    const shape = infer(expectedValues);
    if (shape.kind !== 'unknown') {
      result = cppType(shape);
      initial = "{}";
    }
  } catch { /* Mixed output types may be represented manually. */ }
  const params = plan.parameterTypes.map((type, index) =>
    `${type}${/^(vector|map|string|optional)/.test(type) ? '&' : ''} ${plan.parameterNames[index]}`).join(', ');
  return `#include <bits/stdc++.h>\nusing namespace std;\n\nclass Solution {\npublic:\n    ${result} ${plan.functionName}(${params}) {\n        // Write your solution here\n        return ${initial};\n    }\n};\n`;
}

// This code is appended to the user's Solution class. It serializes genuine
// return values and post-call arguments; stdout from the user's code is kept
// separately as debug output. WASI has no filesystem preopens or network.
const harness = String.raw`
namespace preptrack_harness {
using namespace std;
inline void json(ostream& out, const string& value) {
  out << '"';
  const char* hex = "0123456789abcdef";
  for (unsigned char c : value) {
    if (c == '"' || c == '\\') out << '\\' << char(c);
    else if (c < 32) out << "\\u00" << hex[c >> 4] << hex[c & 15];
    else out << char(c);
  }
  out << '"';
}
inline void json(ostream& out, const char* value) { if (value) json(out, string(value)); else out << "null"; }
inline void json(ostream& out, char value) { json(out, string(1,value)); }
inline void json(ostream& out, nullptr_t) { out << "null"; }
inline void json(ostream& out, bool value) { out << (value ? "true" : "false"); }
template<class T, enable_if_t<is_arithmetic_v<T> && !is_same_v<T,bool> && !is_same_v<T,char>, int> = 0>
void json(ostream& out, T value) {
  if constexpr (is_floating_point_v<T>) {
    if (isinf(value)) { out << (value > 0 ? "\"__PREPTRACK_POS_INF__\"" : "\"__PREPTRACK_NEG_INF__\""); return; }
    if (isnan(value)) { out << "null"; return; }
    out << setprecision(17) << value;
  } else out << +value;
}
template<class T> void json(ostream&, const vector<T>&);
template<class T> void json(ostream&, const optional<T>&);
template<class A, class B> void json(ostream&, const pair<A,B>&);
template<class K,class V> void json(ostream&, const map<K,V>&);
template<class T> void json(ostream& out, const vector<T>& values) {
  out << '[';
  bool first = true;
  for (const auto& value : values) { if (!first) out << ','; first=false; if constexpr (is_same_v<T,bool>) json(out, bool(value)); else json(out,value); }
  out << ']';
}
template<class T> void json(ostream& out, const optional<T>& value) { if (value) json(out,*value); else out << "null"; }
template<class A,class B> void json(ostream& out,const pair<A,B>& value) { out << '['; json(out,value.first); out << ','; json(out,value.second); out << ']'; }
template<class K,class V> void json(ostream& out, const map<K,V>& values) {
  out << '{'; bool first=true;
  for (const auto& kv:values) { if(!first) out << ','; first=false; ostringstream key; key << kv.first; json(out,key.str()); out << ':'; json(out,kv.second); }
  out << '}';
}
template<class Fn,class... Args>
void invoke(Fn&& fn, Args&... args) {
  ostringstream result;
  if constexpr(is_void_v<decltype(fn(args...))>) { fn(args...); result << "null"; }
  else json(result,fn(args...));
  ostringstream after;
  after << '[';
  bool first=true;
  auto emit=[&](auto& arg){if(!first) after << ','; first=false; json(after,arg);};
  (emit(args), ...);
  after << ']';
  cout << "\n__PREPTRACK_RESULT__{\"result\":" << result.str() << ",\"argsAfter\":" << after.str()
       << ",\"returnedVoid\":" << (is_void_v<decltype(fn(args...))> ? "true" : "false") << "}" << endl;
}
}
`;

export function buildCppSource(userCode: string, plan: CppPlan, indexes: number[]): string {
  if (userCode.length > 50_000) throw new Error('Source exceeds the 50 KB limit.');
  const cases = indexes.map(index => `case ${index}: {\n${plan.declarations[index].map((value, i) => `  ${plan.parameterTypes[i]} arg${i} = ${value};`).join('\n')}\n  Solution solution;\n  preptrack_harness::invoke([&](auto&... args) -> decltype(auto) { return solution.${plan.functionName}(args...); }${plan.parameterTypes.map((_,i) => `, arg${i}`).join('')});\n  return 0;\n}`).join('\n');
  // GCC's non-standard umbrella header is common in placement practice.
  // Replace that directive with standard headers for the Clang/WASI toolchain.
  const code = userCode.replace(/^\s*#\s*include\s*[<"]bits\/stdc\+\+\.h[>"]\s*$/gm, headers);
  return `${headers}\nusing namespace std;\n#line 1 "solution.cpp"\n${code}\n#line 1 "preptrack_harness.cpp"\n${harness}\nint main(int argc,char** argv) { if(argc!=2) return 1; switch(stoi(argv[1])) {\n${cases}\n default: return 1; } }\n`;
}

export const CPP_RESULT_MARKER = '__PREPTRACK_RESULT__';
export function parseCppOutput(stdout: string): { result: unknown; argsAfter: unknown[]; returnedVoid: boolean; logs: string[] } {
  const index = stdout.lastIndexOf(CPP_RESULT_MARKER);
  if (index < 0) throw new Error('Your solution exited without returning a test result.');
  const raw = stdout.slice(index + CPP_RESULT_MARKER.length).trim();
  const decoded = JSON.parse(raw, (_, value) => value === '__PREPTRACK_POS_INF__' ? Infinity : value === '__PREPTRACK_NEG_INF__' ? -Infinity : value);
  if (!decoded || !Array.isArray(decoded.argsAfter) || typeof decoded.returnedVoid !== 'boolean' || !('result' in decoded)) throw new Error('Invalid test result.');
  return { ...decoded, logs: stdout.slice(0,index).trim().split('\n').filter(Boolean) };
}
