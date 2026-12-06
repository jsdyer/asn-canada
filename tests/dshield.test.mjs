import test from 'node:test';
import assert from 'node:assert/strict';
import {headline,observation,description,status} from '../web/dshield.mjs';

test('Network headings distinguish one, many and no matching IPs',()=>{
 assert.match(headline(1),/1 reported IPv4 address in/);
 assert.match(headline(2),/2 reported IPv4 addresses in/);
 assert.match(headline(0),/^No matching/);
 assert.match(description,/CoolCode.*10 distinct target IPs/);
 assert.match(status,/unknown.*separate network blocklist/);
});

test('Report and target counts stay distinct and port labels refer to destinations',()=>{
 const text=observation(['192.0.2.1',14,93,23,6]);
 assert.match(text,/93 reports across 14 target IPs/);
 assert.match(text,/192.0.2.1 as the source of TCP traffic to destination port 23 .*Telnet/);
 assert.doesNotMatch(observation(['192.0.2.1',10,10,23,17]),/Telnet/);
 assert.match(observation(['192.0.2.1',10,10,0,0]),/no destination port specified.*protocol is unspecified/);
});
