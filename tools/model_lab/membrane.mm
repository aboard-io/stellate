// Metal seed search for the fundamental of a pitch-bending membrane.
// One SIMD group projects one reference onto a damped chirp, solving for
// unknown strike phase with the two quadratures. Only the whole physical voice scores full kits.
#import <Metal/Metal.h>
#include <cmath>
#include <cstdio>
#include <vector>

static NSString *source = @R"(
#include <metal_stdlib>
using namespace metal;
kernel void project(device const float *samples, device const float4 *proposals,
                    device float *scores, constant uint &n,
                    uint id [[threadgroup_position_in_grid]], uint lane [[thread_index_in_threadgroup]],
                    uint width [[threads_per_simdgroup]]) {
    float4 p=proposals[id];
    float3 sum=0;
    for(uint i=lane;i<n;i+=width){
        float t=float(i)/12000;
        float phase=6.283185307f*p.x*(t+p.y*p.z*(1-exp(-t/p.z)));
        float env=exp(-t/p.w);
        sum+=float3(cos(phase),sin(phase),env)*float3(samples[i],samples[i],1.f)*env;
    }
    sum=simd_sum(sum);
    if(!lane)scores[id]=dot(sum.xy,sum.xy)/max(sum.z,1.e-8f);
}
)";
int main() { @autoreleasepool {
    id<MTLDevice> gpu=MTLCreateSystemDefaultDevice();
    if (!gpu) return 1;
    NSError *error=nil;
    id<MTLLibrary> lib=[gpu newLibraryWithSource:source options:nil error:&error];
    if(!lib){NSLog(@"%@",error);return 1;}
    id<MTLComputePipelineState> pipeline=[gpu newComputePipelineStateWithFunction:[lib newFunctionWithName:@"project"] error:&error];
    if(!pipeline){NSLog(@"%@",error);return 1;}
    auto queue=[gpu newCommandQueue];
    unsigned n,count;
    while(fread(&n,4,1,stdin)==1){
        if(fread(&count,4,1,stdin)!=1||!count||count>1000000||!n||n>48000)return 2;
        @autoreleasepool {
            auto signal=[gpu newBufferWithLength:n*4 options:MTLResourceStorageModeShared];
            auto params=[gpu newBufferWithLength:count*16 options:MTLResourceStorageModeShared];
            auto scores=[gpu newBufferWithLength:count*4 options:MTLResourceStorageModeShared];
            if(fread(signal.contents,4,n,stdin)!=n||fread(params.contents,16,count,stdin)!=count)return 2;
            auto cmd=[queue commandBuffer];
            auto encoder=[cmd computeCommandEncoder];
            [encoder setComputePipelineState:pipeline];
            [encoder setBuffer:signal offset:0 atIndex:0];
            [encoder setBuffer:params offset:0 atIndex:1];
            [encoder setBuffer:scores offset:0 atIndex:2];
            [encoder setBytes:&n length:4 atIndex:3];
            [encoder dispatchThreadgroups:MTLSizeMake(count,1,1) threadsPerThreadgroup:MTLSizeMake(pipeline.threadExecutionWidth,1,1)];
            [encoder endEncoding];[cmd commit];[cmd waitUntilCompleted];
            if(cmd.error){NSLog(@"%@",cmd.error);return 3;}
            fprintf(stderr,"%s: %u projections in %.2f ms (kernel)\n",gpu.name.UTF8String,count,1000*(cmd.GPUEndTime-cmd.GPUStartTime));
            fwrite(scores.contents,4,count,stdout);
        }
    }
}}
