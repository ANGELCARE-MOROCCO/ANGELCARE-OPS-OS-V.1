/** A defensive final parser for application and original vacancy links validated by the publication authority. */
import {publicHttpsUrl} from './native-gate';
export function verifiedExternalApplicationUrl(value:unknown):string|null{
 return publicHttpsUrl(value);
}
