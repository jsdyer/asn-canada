// The feed records destination IPs, which need not represent separate people.
export const description = 'DShield collects firewall reports for the SANS Internet Storm Center. CoolCode shows a source IP when at least 10 distinct target IPs reported traffic with the same destination port and protocol.';
export const caution = 'Repeated traffic to many destinations is worth checking. Legitimate research can look similar. The daily report does not confirm an attack, identify a customer or implicate the provider.';
export const status = 'Blocklist status unknown. DShield publishes a separate network blocklist that this tool does not check.';

export function headline(count) {
 if (!count) return 'No matching DShield reports for this network';
 return count.toLocaleString('en-CA')+' reported IPv4 '+(count===1?'address':'addresses')+' in this network’s ranges · Possible scanning or abuse';
}
export function protocol(n) {
 return ({6:'TCP',17:'UDP',0:'Unspecified'}[n] || 'IP protocol '+n);
}
export function observation(row) {
 const [ip, targets, reports, port, proto] = row;
 const destination = port ? ' to destination port '+port+(proto===6 && port===23?' (commonly Telnet)':'') : ' with no destination port specified';
 const transport = proto ? protocol(proto)+' traffic' : 'traffic';
 return 'DShield recorded '+reports.toLocaleString('en-CA')+' reports across '+targets.toLocaleString('en-CA')+' target IPs. They listed '+ip+' as the source of '+transport+destination+'.'+(proto?'':' The protocol is unspecified.');
}
