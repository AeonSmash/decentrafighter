import type {Texture} from 'three'

/** TextureLoader returns a Texture before its image has decoded. A transparent
 * material alone does not make that uninitialized GPU texture transparent. */
export function textureReady(texture:Texture|null|undefined):boolean {
 const image=texture?.image
 if(!image)return false
 if('complete' in image)return image.complete===true&&image.naturalWidth>0&&image.naturalHeight>0
 return image.width>0&&image.height>0
}
