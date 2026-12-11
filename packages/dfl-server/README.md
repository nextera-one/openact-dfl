# @nextera.one/openact-dfl-server

Experimental in-memory DFL reference server using Express, with coordinate
resolution and validation endpoints.

The automatic dependency on the unavailable legacy `@nextera.one/openlogs`
package is removed. A manually supplied legacy hook can still be detected;
otherwise diagnostics go to the console. It does not establish signed or verified
OpenLogs records. No maintained API compatibility is inferred from the package
name. The separate intent/article example uses pinned public
`@nextera.one/openlogs-sdk` and verifies its signed records explicitly.

Applications remain responsible for authentication, trusted policy/context,
persistence and enforcing decisions before business effects. No server is
deployed by preparing or installing the SDK candidate.

MIT; see [LICENSE](LICENSE). Dependencies retain their own terms and notices.
